package com.example.mobileapp

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.GravityCompat
import androidx.drawerlayout.widget.DrawerLayout
import androidx.lifecycle.lifecycleScope
import com.example.mobileapp.network.RetrofitClient
import com.example.mobileapp.network.model.Announcement
import com.example.mobileapp.network.model.AdminAttendanceOverviewResponse
import com.example.mobileapp.network.model.AdminLeaveSummary
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AdminDashboardActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton

    private lateinit var tvCurrentDateTime: TextView
    private lateinit var tvAdminName: TextView
    private lateinit var statTotalEmployees: TextView
    private lateinit var statPresentToday: TextView
    private lateinit var statLeaveApprovals: TextView
    private lateinit var statLateEmployees: TextView
    private lateinit var tvAnnouncementStatus: TextView
    private lateinit var spAnnouncementType: Spinner
    private lateinit var etAnnouncementContent: EditText
    private lateinit var btnPostAnnouncement: MaterialButton
    private lateinit var btnAnnouncementHistory: MaterialButton
    private lateinit var recentLeaveContainer: LinearLayout

    private val clockHandler = Handler(Looper.getMainLooper())
    private val clockRunnable = object : Runnable {
        override fun run() {
            tvCurrentDateTime.text = SimpleDateFormat("MMM dd, yyyy • hh:mm a", Locale.getDefault()).format(Date())
            clockHandler.postDelayed(this, 1000)
        }
    }

    private var myAnnouncements: List<Announcement> = emptyList()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_admin_dashboard)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE).getString("auth_token", null)
        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupDrawerNavigation()
        setupTypeSpinner()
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
        tvAdminName = findViewById(R.id.tvAdminName)
        statTotalEmployees = findViewById(R.id.statTotalEmployees)
        statPresentToday = findViewById(R.id.statPresentToday)
        statLeaveApprovals = findViewById(R.id.statLeaveApprovals)
        statLateEmployees = findViewById(R.id.statLateEmployees)
        tvAnnouncementStatus = findViewById(R.id.tvAnnouncementStatus)
        spAnnouncementType = findViewById(R.id.spAnnouncementType)
        etAnnouncementContent = findViewById(R.id.etAnnouncementContent)
        btnPostAnnouncement = findViewById(R.id.btnPostAnnouncement)
        btnAnnouncementHistory = findViewById(R.id.btnAnnouncementHistory)
        recentLeaveContainer = findViewById(R.id.recentLeaveContainer)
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
            onAttendance = { startActivity(Intent(this, AdminAttendanceActivity::class.java)); finish() },
            onLeave = { startActivity(Intent(this, AdminLeaveActivity::class.java)); finish() },
            onProfile = { startActivity(Intent(this, AdminProfileActivity::class.java)); finish() },
            onSettings = { startActivity(Intent(this, AdminSettingsActivity::class.java)); finish() },
            onLogout = { showLogoutConfirmation() },
        )

        btnPostAnnouncement.setOnClickListener { handlePostAnnouncementClick() }
        btnAnnouncementHistory.setOnClickListener { showHistoryDialog() }
    }

    private fun setupTypeSpinner() {
        val types = listOf("INFO", "WARNING", "CRITICAL")
        spAnnouncementType.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, types)
    }

    private fun loadDashboardData(token: String) {
        val prefs = getSharedPreferences("app_prefs", MODE_PRIVATE)
        val firstName = prefs.getString("user_first_name", "")?.trim().orEmpty()
        val lastName = prefs.getString("user_last_name", "")?.trim().orEmpty()
        tvAdminName.text = listOf(lastName, firstName).filter { it.isNotBlank() }.joinToString(", ").ifBlank { "Admin" }

        lifecycleScope.launch {
            try {
                val overviewResponse = RetrofitClient.apiService.getAdminAttendanceOverview("Bearer $token")
                if (overviewResponse.isSuccessful) {
                    renderOverview(overviewResponse.body())
                } else {
                    renderOverview(null)
                }

                val leavesResponse = RetrofitClient.apiService.getAdminLeaveRequests("Bearer $token")
                val leaves = if (leavesResponse.isSuccessful) leavesResponse.body().orEmpty() else emptyList()
                renderRecentLeaves(leaves)

                val announcementsResponse = RetrofitClient.apiService.getMyAnnouncements("Bearer $token")
                myAnnouncements = if (announcementsResponse.isSuccessful) announcementsResponse.body().orEmpty() else emptyList()
            } catch (e: Exception) {
                tvAnnouncementStatus.text = "Error loading admin dashboard: ${e.message}"
            }
        }
    }

    private fun renderOverview(overview: AdminAttendanceOverviewResponse?) {
        val stats = overview?.stats.orEmpty()
        val totalMembers = overview?.totalMembers ?: 0
        val present = stats.firstOrNull { it.title.equals("Present", true) }?.value ?: 0L
        val late = stats.firstOrNull { it.title.equals("Late", true) }?.value ?: 0L
        val pendingLeaves = stats.firstOrNull { it.title.equals("Absent", true) }?.value ?: 0L

        statTotalEmployees.text = totalMembers.toString()
        statPresentToday.text = present.toString()
        statLeaveApprovals.text = "$pendingLeaves pending"
        statLateEmployees.text = late.toString()
    }

    private fun renderRecentLeaves(leaves: List<AdminLeaveSummary>) {
        recentLeaveContainer.removeAllViews()

        if (leaves.isEmpty()) {
            recentLeaveContainer.addView(createEmptyTextView("No leave requests found."))
            return
        }

        val pendingCount = leaves.count { it.status.equals("PENDING", true) }
        statLeaveApprovals.text = "$pendingCount pending"

        leaves.sortedByDescending { it.timestamp.orEmpty() }
            .take(3)
            .forEach { leave -> recentLeaveContainer.addView(createLeaveCard(leave)) }
    }

    private fun createLeaveCard(leave: AdminLeaveSummary): View {
        val card = com.google.android.material.card.MaterialCardView(this).apply {
            radius = resources.displayMetrics.density * 12
            cardElevation = resources.displayMetrics.density * 4
            setCardBackgroundColor(0xFF1A1A1A.toInt())
            strokeColor = 0xFF2A2A2A.toInt()
            strokeWidth = 1
            val params = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            params.bottomMargin = (10 * resources.displayMetrics.density).toInt()
            layoutParams = params
        }

        val wrapper = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(16, 16, 16, 16)
        }

        wrapper.addView(TextView(this).apply {
            text = leave.employee.orEmpty().ifBlank { "Unknown" }
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 15f
        })

        wrapper.addView(TextView(this).apply {
            text = "${leave.type.orEmpty()} • ${leave.totalDays ?: 0} day(s)"
            setTextColor(0xFFC7D2FE.toInt())
            textSize = 13f
            setPadding(0, 6, 0, 0)
        })

        wrapper.addView(TextView(this).apply {
            text = "${leave.status.orEmpty().ifBlank { "PENDING" }} • ${leave.timestamp.orEmpty().replace("T", " ").replace("Z", "")}".trim()
            setTextColor(0xFF9CA3AF.toInt())
            textSize = 12f
            setPadding(0, 6, 0, 0)
        })

        card.addView(wrapper)
        return card
    }

    private fun handlePostAnnouncementClick() {
        val content = etAnnouncementContent.text?.toString().orEmpty().trim()
        if (content.isBlank()) {
            tvAnnouncementStatus.text = "Please enter an announcement."
            return
        }

        AlertDialog.Builder(this)
            .setTitle("Confirm Announcement")
            .setMessage("Are you sure you want to post this announcement?")
            .setPositiveButton("Confirm") { _, _ -> confirmAnnouncement() }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun confirmAnnouncement() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE).getString("auth_token", null) ?: return
        val content = etAnnouncementContent.text?.toString().orEmpty().trim()
        val type = spAnnouncementType.selectedItem?.toString().orEmpty().ifBlank { "INFO" }

        lifecycleScope.launch {
            try {
                tvAnnouncementStatus.text = "Posting announcement..."
                val response = RetrofitClient.apiService.createAnnouncement(
                    "Bearer $token",
                    mapOf("content" to content, "type" to type)
                )
                if (response.isSuccessful) {
                    etAnnouncementContent.setText("")
                    tvAnnouncementStatus.text = "Announcement posted successfully!"
                    val updated = RetrofitClient.apiService.getMyAnnouncements("Bearer $token")
                    if (updated.isSuccessful) myAnnouncements = updated.body().orEmpty()
                } else {
                    tvAnnouncementStatus.text = "Failed to post announcement."
                }
            } catch (e: Exception) {
                tvAnnouncementStatus.text = "Error posting announcement: ${e.message}"
            }
        }
    }

    private fun showHistoryDialog() {
        if (myAnnouncements.isEmpty()) {
            Toast.makeText(this, "No announcements yet", Toast.LENGTH_SHORT).show()
            return
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(20, 20, 20, 20)
        }

        myAnnouncements.forEach { announcement ->
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(16, 16, 16, 16)
            }

            row.addView(TextView(this).apply {
                text = (announcement.type ?: "INFO").uppercase(Locale.getDefault())
                setTextColor(0xFF818CF8.toInt())
            })

            row.addView(TextView(this).apply {
                text = announcement.content.orEmpty()
                setTextColor(0xFFE5E7EB.toInt())
                setPadding(0, 6, 0, 6)
            })

            val actions = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
            }

            actions.addView(MaterialButton(this).apply {
                text = "Edit"
                setOnClickListener { showEditAnnouncementDialog(announcement) }
            })
            actions.addView(MaterialButton(this).apply {
                text = "Delete"
                setOnClickListener { deleteAnnouncement(announcement) }
            })

            row.addView(actions)
            container.addView(row)
        }

        AlertDialog.Builder(this)
            .setTitle("Announcement History")
            .setView(container)
            .setPositiveButton("Close", null)
            .show()
    }

    private fun showEditAnnouncementDialog(announcement: Announcement) {
        val input = EditText(this).apply {
            setText(announcement.content.orEmpty())
            setPadding(20, 20, 20, 20)
        }

        AlertDialog.Builder(this)
            .setTitle("Edit Announcement")
            .setView(input)
            .setPositiveButton("Save") { _, _ -> saveEditedAnnouncement(announcement, input.text.toString().trim()) }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun saveEditedAnnouncement(announcement: Announcement, content: String) {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE).getString("auth_token", null) ?: return
        val id = announcement.id ?: return
        if (content.isBlank()) {
            Toast.makeText(this, "Content cannot be empty", Toast.LENGTH_SHORT).show()
            return
        }

        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.updateAnnouncement("Bearer $token", id.toString(), mapOf("content" to content))
                if (response.isSuccessful) {
                    myAnnouncements = RetrofitClient.apiService.getMyAnnouncements("Bearer $token").body().orEmpty()
                    Toast.makeText(this@AdminDashboardActivity, "Announcement updated", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this@AdminDashboardActivity, "Error updating announcement: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun deleteAnnouncement(announcement: Announcement) {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE).getString("auth_token", null) ?: return
        val id = announcement.id ?: return

        AlertDialog.Builder(this)
            .setTitle("Delete Announcement")
            .setMessage("Are you sure you want to delete this announcement?")
            .setPositiveButton("Delete") { _, _ ->
                lifecycleScope.launch {
                    try {
                        val response = RetrofitClient.apiService.deleteAnnouncement("Bearer $token", id.toString())
                        if (response.isSuccessful) {
                            myAnnouncements = RetrofitClient.apiService.getMyAnnouncements("Bearer $token").body().orEmpty()
                            Toast.makeText(this@AdminDashboardActivity, "Announcement deleted", Toast.LENGTH_SHORT).show()
                        }
                    } catch (e: Exception) {
                        Toast.makeText(this@AdminDashboardActivity, "Error deleting announcement: ${e.message}", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun createEmptyTextView(message: String): TextView {
        return TextView(this).apply {
            text = message
            setTextColor(0xFF9CA3AF.toInt())
            textSize = 14f
            setPadding(0, 8, 0, 8)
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
                Toast.makeText(this@AdminDashboardActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@AdminDashboardActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

