package com.example.mobileapp.network.model

data class AdminAttendanceOverviewResponse(
    val members: List<AdminAttendanceMember>?,
    val stats: List<AdminAttendanceStat>?,
    val totalMembers: Int?
)

data class AdminAttendanceStat(
    val title: String?,
    val value: Long?
)

data class AdminAttendanceMember(
    val id: String?,
    val name: String?,
    val email: String?,
    val date: String?,
    val clockIn: String?,
    val clockOut: String?,
    val hours: String?,
    val status: String?
)

data class AdminLeaveSummary(
    val id: String?,
    val subject: String?,
    val employee: String?,
    val timestamp: String?,
    val type: String?,
    val totalDays: Int?,
    val body: String?,
    val status: String?
)

