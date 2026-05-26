package com.example.mobileapp.network

import com.example.mobileapp.network.model.Announcement
import com.example.mobileapp.network.model.AnnouncementPageResponse
import com.example.mobileapp.network.model.AttendanceRecord
import com.example.mobileapp.network.model.AttendanceResponse
import com.example.mobileapp.network.model.AdminAttendanceOverviewResponse
import com.example.mobileapp.network.model.AdminLeaveSummary
import com.example.mobileapp.network.model.AuthRequest
import com.example.mobileapp.network.model.AuthResponse
import com.example.mobileapp.network.model.CreateLeaveRequestPayload
import com.example.mobileapp.network.model.LeaveRequest
import com.example.mobileapp.network.model.LeaveRequestPageResponse
import com.example.mobileapp.network.model.UserProfile
import com.example.mobileapp.network.model.UserRegistrationRequest
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import retrofit2.http.Query

interface ApiService {

    // ====== AUTH ======
    @POST("api/auth/login")
    suspend fun login(@Body request: AuthRequest): Response<AuthResponse>

    @POST("api/auth/register")
    suspend fun register(@Body request: UserRegistrationRequest): Response<Map<String, Any>>

    @POST("api/auth/logout")
    suspend fun logout(@Header("Authorization") token: String): Response<Map<String, Any>>

    // ====== USER ======
    @GET("api/users/me")
    suspend fun getUserProfile(@Header("Authorization") token: String): Response<UserProfile>

    @PUT("api/users/me")
    suspend fun updateUserProfile(
        @Header("Authorization") token: String,
        @Body profile: UserProfile
    ): Response<UserProfile>

    // ====== ATTENDANCE ======
    @GET("api/attendance/me")
    suspend fun getAttendance(@Header("Authorization") token: String): Response<AttendanceResponse>

    @POST("api/attendance/clock-in")
    suspend fun clockIn(@Header("Authorization") token: String): Response<Map<String, Any>>

    @POST("api/attendance/clock-out")
    suspend fun clockOut(@Header("Authorization") token: String): Response<Map<String, Any>>

    @POST("api/attendance/break/start")
    suspend fun breakStart(@Header("Authorization") token: String): Response<Map<String, Any>>

    @POST("api/attendance/break/end")
    suspend fun breakEnd(@Header("Authorization") token: String): Response<Map<String, Any>>

    @GET("api/attendance/admin/overview")
    suspend fun getAdminAttendanceOverview(
        @Header("Authorization") token: String
    ): Response<AdminAttendanceOverviewResponse>

    // ====== ANNOUNCEMENTS ======
    @GET("api/announcements/all")
    suspend fun getAnnouncements(
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 100
    ): Response<AnnouncementPageResponse>

    @POST("api/announcements/create")
    suspend fun createAnnouncement(
        @Header("Authorization") token: String,
        @Body payload: Map<String, String>
    ): Response<Announcement>

    @POST("api/announcements/{id}/read")
    suspend fun markAnnouncementAsRead(
        @Path("id") announcementId: Long,
        @Header("Authorization") token: String
    ): Response<Map<String, Any>>

    @GET("api/announcements/my-announcements")
    suspend fun getMyAnnouncements(
        @Header("Authorization") token: String
    ): Response<List<Announcement>>

    @PUT("api/announcements/{id}")
    suspend fun updateAnnouncement(
        @Header("Authorization") token: String,
        @Path("id") announcementId: String,
        @Body payload: Map<String, String>
    ): Response<Announcement>

    @DELETE("api/announcements/{id}")
    suspend fun deleteAnnouncement(
        @Header("Authorization") token: String,
        @Path("id") announcementId: String
    ): Response<Map<String, Any>>

    @GET("api/announcements/unread/count")
    suspend fun getUnreadAnnouncementCount(
        @Header("Authorization") token: String
    ): Response<Map<String, Any>>

    // ====== LEAVE REQUESTS ======
    @GET("api/leave-requests/me")
    suspend fun getLeaveRequests(
        @Header("Authorization") token: String,
        @Query("page") page: Int = 0,
        @Query("size") size: Int = 100
    ): Response<LeaveRequestPageResponse>

    @GET("api/leave-requests")
    suspend fun getAdminLeaveRequests(
        @Header("Authorization") token: String
    ): Response<List<AdminLeaveSummary>>

    @POST("api/leave-requests")
    suspend fun createLeaveRequest(
        @Header("Authorization") token: String,
        @Body payload: CreateLeaveRequestPayload
    ): Response<LeaveRequest>
}