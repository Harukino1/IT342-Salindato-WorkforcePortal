package com.example.mobileapp.network.model

data class LeaveRequest(
    val id: Long?,
    val userId: String?,
    val leaveType: String?,
    val startDate: String?,
    val endDate: String?,
    val reason: String?,
    val status: String?,
    val createdAt: String?,
    val updatedAt: String?,
    val approvedBy: String?,
    val approvedAt: String?
)

data class LeaveRequestPageResponse(
    val content: List<LeaveRequest>?,
    val totalElements: Long?,
    val totalPages: Int?
)

data class CreateLeaveRequestPayload(
    val leaveType: String,
    val startDate: String,
    val endDate: String,
    val reason: String
)

