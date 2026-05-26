package com.example.mobileapp

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.GravityCompat
import androidx.drawerlayout.widget.DrawerLayout
import androidx.lifecycle.lifecycleScope
import com.example.mobileapp.network.RetrofitClient
import com.example.mobileapp.network.model.Announcement
import com.example.mobileapp.network.model.AttendanceRecord
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class DashboardActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var tvCurrentDateTime: TextView
    private lateinit var tvWelcomeName: TextView
    private lateinit var tvUnreadCount: TextView
    private lateinit var btnClockIn: MaterialButton
    private lateinit var announcementsContainer: LinearLayout
    private lateinit var activityContainer: LinearLayout

    private val clockHandler = Handler(Looper.getMainLooper())
    private val clockRunnable = object : Runnable {
        override fun run() {
            tvCurrentDateTime.text = SimpleDateFormat("MMM dd, yyyy • hh:mm a", Locale.getDefault()).format(Date())
            clockHandler.postDelayed(this, 1000)
        }
    }

    private var isClockedIn = false
    private var readAnnouncementIds = mutableSetOf<Long>()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main_dashboard)

        val prefs = getSharedPreferences("app_prefs", MODE_PRIVATE)
        val token = prefs.getString("auth_token", null)
        val userRole = prefs.getString("user_role", "member")

        if (token == null) {
            Toast.makeText(this, "Please login first", Toast.LENGTH_SHORT).show()
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        if (userRole == "admin") {
            startActivity(Intent(this, AdminDashboardActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupDrawerNavigation()
        loadDashboardData(token)
        clockHandler.post(clockRunnable)
    }

    override fun onDestroy() {
        clockHandler.removeCallbacks(clockRunnable)
        super.onDestroy()
    }

    private fun initializeViews() {
        drawerLayout = findViewById(R.id.drawerLayout)
        btnMenu = findViewById(R.id.btnMenu)
        navDashboard = findViewById(R.id.navDashboard)
        navAttendance = findViewById(R.id.navAttendance)
        navLeave = findViewById(R.id.navLeave)
        navProfile = findViewById(R.id.navProfile)
        navSettings = findViewById(R.id.navSettings)
        btnLogout = findViewById(R.id.btnLogout)
        tvCurrentDateTime = findViewById(R.id.tvCurrentDateTime)
        tvWelcomeName = findViewById(R.id.tvWelcomeName)
        tvUnreadCount = findViewById(R.id.tvUnreadCount)
        btnClockIn = findViewById(R.id.btnClockIn)
        announcementsContainer = findViewById(R.id.announcementsContainer)
        activityContainer = findViewById(R.id.activityContainer)
    }

    private fun setupDrawerNavigation() {
        DrawerNavigationHelper.bind(
            drawerLayout = drawerLayout,
            menuButton = btnMenu,
            activeItemId = "dashboard",
            navDashboard = navDashboard,
            navAttendance = navAttendance,
            navLeave = navLeave,
            navProfile = navProfile,
            navSettings = navSettings,
            logoutButton = btnLogout,
            onDashboard = { drawerLayout.closeDrawer(GravityCompat.START) },
            onAttendance = { startActivity(Intent(this, AttendanceActivity::class.java)); finish() },
            onLeave = { startActivity(Intent(this, LeaveActivity::class.java)); finish() },
            onProfile = { startActivity(Intent(this, ProfileActivity::class.java)); finish() },
            onSettings = { startActivity(Intent(this, SettingsActivity::class.java)); finish() },
            onLogout = { showLogoutConfirmation() },
        )

        btnClockIn.setOnClickListener { handleClockIn() }
    }

    private fun loadDashboardData(token: String) {
        val prefs = getSharedPreferences("app_prefs", MODE_PRIVATE)
        val firstName = prefs.getString("user_first_name", "")?.trim().orEmpty()
        val lastName = prefs.getString("user_last_name", "")?.trim().orEmpty()
        tvWelcomeName.text = listOf(lastName, firstName).filter { it.isNotBlank() }.joinToString(", ").ifBlank { "Member" }

        lifecycleScope.launch {
            try {
                val attendanceResponse = RetrofitClient.apiService.getAttendance("Bearer $token")
                if (attendanceResponse.isSuccessful) {
                    val attendance = attendanceResponse.body()
                    isClockedIn = attendance?.isClockedIn == true
                    updateClockButton()
                    bindActivityEntries(attendance?.records.orEmpty())
                }

                val announcementsResponse = RetrofitClient.apiService.getAnnouncements()
                if (announcementsResponse.isSuccessful) {
                    val announcements = announcementsResponse.body()?.content.orEmpty()
                    bindAnnouncements(announcements, token)
                }

                val unreadResponse = RetrofitClient.apiService.getUnreadAnnouncementCount("Bearer $token")
                if (unreadResponse.isSuccessful) {
                    val unreadCount = (unreadResponse.body()?.get("unreadCount") as? Number)?.toInt() ?: 0
                    tvUnreadCount.text = if (unreadCount > 0) "$unreadCount unread announcement(s)" else "No unread announcements"
                }
            } catch (e: Exception) {
                Toast.makeText(this@DashboardActivity, "Error loading dashboard: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun bindAnnouncements(announcements: List<Announcement>, token: String) {
        announcementsContainer.removeAllViews()

        if (announcements.isEmpty()) {
            announcementsContainer.addView(createEmptyTextView("No announcements available."))
            return
        }

        announcements.take(5).forEach { announcement ->
            val card = createAnnouncementCard(announcement, token)
            announcementsContainer.addView(card)
        }
    }

    private fun createAnnouncementCard(announcement: Announcement, token: String): View {
        val card = com.google.android.material.card.MaterialCardView(this).apply {
            radius = resources.displayMetrics.density * 12
            cardElevation = resources.displayMetrics.density * 4
            setCardBackgroundColor(0xFF1A1A1A.toInt())
            strokeColor = 0xFF2A2A2A.toInt()
            strokeWidth = 1
            val params = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            params.bottomMargin = (12 * resources.displayMetrics.density).toInt()
            layoutParams = params
        }

        val wrapper = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(16, 16, 16, 16)
        }

        val typeBadge = TextView(this).apply {
            text = (announcement.type ?: "INFO").uppercase(Locale.getDefault())
            setTextColor(0xFFE0E7FF.toInt())
            setBackgroundColor(0x336366F1)
            setPadding(12, 6, 12, 6)
        }

        val content = TextView(this).apply {
            text = announcement.content.orEmpty()
            setTextColor(0xFFE5E7EB.toInt())
            textSize = 14f
            setPadding(0, 12, 0, 12)
        }

        val date = TextView(this).apply {
            text = announcement.createdAt?.let { formatBackendDate(it) } ?: ""
            setTextColor(0xFF9CA3AF.toInt())
            textSize = 12f
        }

        wrapper.addView(typeBadge)
        wrapper.addView(content)
        wrapper.addView(date)
        card.addView(wrapper)
        card.setOnClickListener { showAnnouncementDialog(announcement, token) }
        return card
    }

    private fun showAnnouncementDialog(announcement: Announcement, token: String) {
        val announcementId = announcement.id ?: return
        if (!readAnnouncementIds.contains(announcementId)) {
            lifecycleScope.launch {
                try {
                    RetrofitClient.apiService.markAnnouncementAsRead(announcementId, "Bearer $token")
                    readAnnouncementIds.add(announcementId)
                } catch (_: Exception) {
                }
            }
        }

        AlertDialog.Builder(this)
            .setTitle(announcement.type ?: "Announcement")
            .setMessage(announcement.content.orEmpty())
            .setPositiveButton("Close", null)
            .show()
    }

    private fun bindActivityEntries(records: List<AttendanceRecord>) {
        activityContainer.removeAllViews()
        val today = records.firstOrNull()

        if (today == null) {
            activityContainer.addView(createEmptyTextView("No attendance activity logged yet."))
            return
        }

        buildActivityEntries(today).forEach { (label, timestamp) ->
            val row = TextView(this).apply {
                text = "$label • ${formatBackendDate(timestamp)}"
                setTextColor(0xFFE5E7EB.toInt())
                textSize = 13f
                setPadding(0, 8, 0, 8)
            }
            activityContainer.addView(row)
        }
    }

    private fun buildActivityEntries(record: AttendanceRecord): List<Pair<String, String>> {
        val entries = mutableListOf<Pair<String, String>>()
        if (!record.clockIn.isNullOrBlank()) entries += "Clock In" to record.clockIn
        if (!record.breakStartedAt.isNullOrBlank()) entries += "Break" to record.breakStartedAt
        if (!record.clockOut.isNullOrBlank()) {
            if ((record.breakDuration ?: 0L) > 0L) entries += "Break Off" to record.clockOut
            entries += "Clock Out" to record.clockOut
        }
        return entries
    }

    private fun handleClockIn() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE).getString("auth_token", null) ?: return
        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.clockIn("Bearer $token")
                if (response.isSuccessful) {
                    isClockedIn = true
                    updateClockButton()
                    Toast.makeText(this@DashboardActivity, "Clocked in successfully", Toast.LENGTH_SHORT).show()
                    startActivity(Intent(this@DashboardActivity, AttendanceActivity::class.java))
                } else {
                    Toast.makeText(this@DashboardActivity, "Already clocked in", Toast.LENGTH_SHORT).show()
                    isClockedIn = true
                    updateClockButton()
                }
            } catch (e: Exception) {
                Toast.makeText(this@DashboardActivity, "Error clocking in: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun updateClockButton() {
        btnClockIn.text = if (isClockedIn) "Already Clocked In" else "Clock In"
        btnClockIn.isEnabled = !isClockedIn
        btnClockIn.alpha = if (isClockedIn) 0.6f else 1f
    }

    private fun createEmptyTextView(message: String): TextView {
        return TextView(this).apply {
            text = message
            setTextColor(0xFF9CA3AF.toInt())
            textSize = 14f
            setPadding(0, 8, 0, 8)
        }
    }

    private fun formatBackendDate(value: String): String {
        return try {
            value.replace("T", " ").replace("Z", "")
        } catch (_: Exception) {
            value
        }
    }

    private fun showLogoutConfirmation() {
        AlertDialog.Builder(this)
            .setTitle("Confirm Logout")
            .setMessage("Are you sure you want to logout?")
            .setPositiveButton("Logout") { _, _ -> logoutUser() }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun logoutUser() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE).getString("auth_token", null)
        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        lifecycleScope.launch {
            try {
                RetrofitClient.apiService.logout("Bearer $token")
            } catch (_: Exception) {
            } finally {
                getSharedPreferences("app_prefs", MODE_PRIVATE).edit().apply {
                    remove("auth_token")
                    remove("user_role")
                    apply()
                }

                Toast.makeText(this@DashboardActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@DashboardActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}