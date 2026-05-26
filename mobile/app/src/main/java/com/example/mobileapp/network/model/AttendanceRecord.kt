package com.example.mobileapp.network.model

data class AttendanceRecord(
    val id: Long?,
    val clockIn: String?,
    val clockOut: String?,
    val breakStartedAt: String?,
    val breakDuration: Long?,
    val date: String?,
    val hours: String?
)

data class AttendanceResponse(
    val isClockedIn: Boolean,
    val records: List<AttendanceRecord>?
)

