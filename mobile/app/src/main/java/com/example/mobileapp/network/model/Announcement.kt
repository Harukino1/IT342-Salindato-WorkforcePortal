package com.example.mobileapp.network.model

data class Announcement(
    val id: Long?,
    val content: String?,
    val type: String?,
    val createdAt: String?
)

data class AnnouncementPageResponse(
    val content: List<Announcement>?,
    val totalElements: Long?,
    val totalPages: Int?
)

