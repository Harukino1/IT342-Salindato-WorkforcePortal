package edu.cit.salindato.workforceportal.features.attendance.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import edu.cit.salindato.workforceportal.features.attendance.model.Attendance;
import edu.cit.salindato.workforceportal.features.attendance.repository.AttendanceRepository;
import edu.cit.salindato.workforceportal.features.auth.model.User;
import edu.cit.salindato.workforceportal.features.auth.repository.UserRepository;
import edu.cit.salindato.workforceportal.features.auth.service.AuthService;

@Service
public class AttendanceService {

    @Autowired
    private AttendanceRepository attendanceRepository;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Transactional
    public Attendance clockIn(String token) {
        User user = authService.getCurrentUser(token);

        if (attendanceRepository.findFirstByUserIdAndClockOutIsNullOrderByClockInDesc(user.getId()).isPresent()) {
            throw new RuntimeException("You are already clocked in");
        }

        Attendance attendance = Attendance.builder()
                .userId(user.getId())
                .date(LocalDate.now())
                .clockIn(LocalDateTime.now())
                .status("PRESENT")
                .breakDuration(0)
                .breakStartedAt(null)
                .build();

        return attendanceRepository.save(attendance);
    }

    @Transactional
    public Attendance clockOut(String token) {
        User user = authService.getCurrentUser(token);

        Attendance attendance = getOpenAttendance(user.getId());

        if (attendance.getBreakStartedAt() != null) {
            int extraBreakSeconds = calculateBreakSeconds(attendance.getBreakStartedAt(), LocalDateTime.now());
            int currentBreakSeconds = attendance.getBreakDuration() == null ? 0 : Math.max(0, attendance.getBreakDuration());
            attendance.setBreakDuration(Math.max(0, currentBreakSeconds + extraBreakSeconds));
            attendance.setBreakStartedAt(null);
        }

        LocalDateTime now = LocalDateTime.now();
        attendance.setClockOut(now);

        int breakSeconds = attendance.getBreakDuration() == null ? 0 : Math.max(0, attendance.getBreakDuration());
        long workedSeconds = Math.max(0, Duration.between(attendance.getClockIn(), now).getSeconds() - breakSeconds);
        BigDecimal totalHours = BigDecimal.valueOf(workedSeconds)
            .divide(BigDecimal.valueOf(3600), 2, RoundingMode.HALF_UP);

        attendance.setTotalHours(totalHours);
        attendance.setStatus("COMPLETED");

        return attendanceRepository.save(attendance);
    }

    @Transactional
    public Attendance startBreak(String token) {
        User user = authService.getCurrentUser(token);
        Attendance attendance = getOpenAttendance(user.getId());

        if (attendance.getBreakStartedAt() != null) {
            throw new RuntimeException("Break already active");
        }

        attendance.setBreakStartedAt(LocalDateTime.now());
        attendance.setStatus("ON_BREAK");
        return attendanceRepository.save(attendance);
    }

    @Transactional
    public Attendance endBreak(String token) {
        User user = authService.getCurrentUser(token);
        Attendance attendance = getOpenAttendance(user.getId());

        if (attendance.getBreakStartedAt() == null) {
            throw new RuntimeException("No active break found");
        }

        int extraBreakSeconds = calculateBreakSeconds(attendance.getBreakStartedAt(), LocalDateTime.now());
        int previousBreakSeconds = attendance.getBreakDuration() == null ? 0 : Math.max(0, attendance.getBreakDuration());

        attendance.setBreakDuration(Math.max(0, previousBreakSeconds + extraBreakSeconds));
        attendance.setBreakStartedAt(null);
        attendance.setStatus("PRESENT");
        return attendanceRepository.save(attendance);
    }

    public List<Attendance> getRecentAttendance(String token) {
        User user = authService.getCurrentUser(token);
        return attendanceRepository.findTop10ByUserIdOrderByClockInDesc(user.getId());
    }

    public boolean isCurrentlyClockedIn(String token) {
        User user = authService.getCurrentUser(token);
        return attendanceRepository.findFirstByUserIdAndClockOutIsNullOrderByClockInDesc(user.getId()).isPresent();
    }

    public Map<String, Object> getAdminAttendanceOverview(String token) {
        User currentUser = authService.getCurrentUser(token);
        if (!isAdminRole(currentUser.getRole())) {
            throw new RuntimeException("Unauthorized access");
        }

        List<User> members = userRepository.findByStatusIgnoreCaseAndRoleIgnoreCaseOrderByFirstNameAscLastNameAsc("ACTIVE", "Member");
        List<Map<String, Object>> rows = new ArrayList<>();

        long presentCount = 0;
        long absentCount = 0;
        long lateCount = 0;
        long clockedInCount = 0;

        for (User member : members) {
            Attendance latestAttendance = attendanceRepository.findFirstByUserIdOrderByClockInDesc(member.getId()).orElse(null);
            Map<String, Object> row = new HashMap<>();
            row.put("id", member.getId());
            row.put("name", buildDisplayName(member));
            row.put("email", member.getEmail());
            row.put("date", latestAttendance != null ? latestAttendance.getDate() : null);
            row.put("clockIn", latestAttendance != null ? latestAttendance.getClockIn() : null);
            row.put("clockOut", latestAttendance != null ? latestAttendance.getClockOut() : null);
            row.put("hours", latestAttendance != null ? latestAttendance.getTotalHours() : null);

            String status = resolveDisplayStatus(latestAttendance);
            row.put("status", status);
            rows.add(row);

            switch (status) {
                case "Present" -> presentCount++;
                case "Late" -> lateCount++;
                case "Clocked-in" -> clockedInCount++;
                default -> absentCount++;
            }
        }

        List<Map<String, Object>> stats = new ArrayList<>();
        stats.add(buildStat("Present", presentCount));
        stats.add(buildStat("Absent", absentCount));
        stats.add(buildStat("Late", lateCount));
        stats.add(buildStat("Clocked-in", clockedInCount));

        Map<String, Object> response = new HashMap<>();
        response.put("members", rows);
        response.put("stats", stats);
        response.put("totalMembers", members.size());
        return response;
    }

    private Attendance getOpenAttendance(String userId) {
        return attendanceRepository
                .findFirstByUserIdAndClockOutIsNullOrderByClockInDesc(userId)
                .orElseThrow(() -> new RuntimeException("No active clock-in found"));
    }

    private boolean isAdminRole(String role) {
        if (role == null) {
            return false;
        }

        String normalizedRole = role.trim().toLowerCase();
        return "admin".equals(normalizedRole) || "manager".equals(normalizedRole);
    }

    private String buildDisplayName(User member) {
        String firstName = member.getFirstName() != null ? member.getFirstName().trim() : "";
        String lastName = member.getLastName() != null ? member.getLastName().trim() : "";
        String fullName = (firstName + " " + lastName).trim();
        return fullName.isEmpty() ? member.getEmail() : fullName;
    }

    private String resolveDisplayStatus(Attendance attendance) {
        if (attendance == null || attendance.getClockIn() == null) {
            return "Absent";
        }

        if (attendance.getClockOut() == null) {
            return "Clocked-in";
        }

        LocalTime clockInTime = attendance.getClockIn().toLocalTime();
        LocalTime lateThreshold = LocalTime.of(10, 0);
        return !clockInTime.isBefore(lateThreshold) ? "Late" : "Present";
    }

    private Map<String, Object> buildStat(String title, long value) {
        Map<String, Object> stat = new HashMap<>();
        stat.put("title", title);
        stat.put("value", value);
        return stat;
    }

    private int calculateBreakSeconds(LocalDateTime start, LocalDateTime end) {
        long breakSeconds = Math.max(0, Duration.between(start, end).getSeconds());
        return (int) breakSeconds;
    }
}
