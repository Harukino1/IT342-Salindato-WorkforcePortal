package com.example.mobileapp

import android.content.Intent
import android.os.Bundle
import android.widget.EditText
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.GravityCompat
import androidx.drawerlayout.widget.DrawerLayout
import androidx.lifecycle.lifecycleScope
import com.example.mobileapp.network.RetrofitClient
import com.example.mobileapp.network.model.CreateLeaveRequestPayload
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch

class LeaveActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var btnNewLeaveRequest: MaterialButton
    private lateinit var leaveContainer: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_leave)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadLeaveRequests(token)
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
        btnNewLeaveRequest = findViewById(R.id.btnNewLeaveRequest)
        leaveContainer = findViewById(R.id.leaveContainer)
    }

    private fun setupNavigation() {
        DrawerNavigationHelper.bind(
            drawerLayout = drawerLayout,
            menuButton = btnMenu,
            activeItemId = "leave",
            navDashboard = navDashboard,
            navAttendance = navAttendance,
            navLeave = navLeave,
            navProfile = navProfile,
            navSettings = navSettings,
            logoutButton = btnLogout,
            onDashboard = { startActivity(Intent(this, DashboardActivity::class.java)); finish() },
            onAttendance = { startActivity(Intent(this, AttendanceActivity::class.java)); finish() },
            onLeave = { drawerLayout.closeDrawer(GravityCompat.START) },
            onProfile = { startActivity(Intent(this, ProfileActivity::class.java)); finish() },
            onSettings = { startActivity(Intent(this, SettingsActivity::class.java)); finish() },
            onLogout = { showLogoutConfirmation() },
        )

        btnNewLeaveRequest.setOnClickListener {
            showNewLeaveRequestDialog()
        }
    }


    private fun loadLeaveRequests(token: String) {
        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.getLeaveRequests("Bearer $token")
                if (response.isSuccessful) {
                    leaveContainer.removeAllViews()
                    response.body()?.content?.forEach { request ->
                        val requestView = TextView(this@LeaveActivity)
                        requestView.text = "${request.leaveType}: ${request.startDate} to ${request.endDate}\nStatus: ${request.status}"
                        requestView.setTextColor(ContextCompat.getColor(this@LeaveActivity, android.R.color.white))
                        requestView.setPadding(10, 10, 10, 10)
                        leaveContainer.addView(requestView)
                    }
                }
            } catch (e: Exception) {
                Toast.makeText(this@LeaveActivity, "Error loading leave requests: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun showNewLeaveRequestDialog() {
        val dialogView = LinearLayout(this)
        dialogView.orientation = LinearLayout.VERTICAL
        dialogView.setPadding(20, 20, 20, 20)

        val leaveTypeInput = EditText(this)
        leaveTypeInput.hint = "Leave Type (e.g., Sick Leave)"
        leaveTypeInput.setPadding(10, 10, 10, 10)
        dialogView.addView(leaveTypeInput)

        val startDateInput = EditText(this)
        startDateInput.hint = "Start Date (YYYY-MM-DD)"
        startDateInput.setPadding(10, 10, 10, 10)
        dialogView.addView(startDateInput)

        val endDateInput = EditText(this)
        endDateInput.hint = "End Date (YYYY-MM-DD)"
        endDateInput.setPadding(10, 10, 10, 10)
        dialogView.addView(endDateInput)

        val reasonInput = EditText(this)
        reasonInput.hint = "Reason"
        reasonInput.setPadding(10, 10, 10, 10)
        dialogView.addView(reasonInput)

        AlertDialog.Builder(this)
            .setTitle("New Leave Request")
            .setView(dialogView)
            .setPositiveButton("Submit") { _, _ ->
                submitLeaveRequest(leaveTypeInput.text.toString(), startDateInput.text.toString(), endDateInput.text.toString(), reasonInput.text.toString())
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun submitLeaveRequest(leaveType: String, startDate: String, endDate: String, reason: String) {
        if (leaveType.isEmpty() || startDate.isEmpty() || endDate.isEmpty() || reason.isEmpty()) {
            Toast.makeText(this, "Please fill all fields", Toast.LENGTH_SHORT).show()
            return
        }

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) return

        lifecycleScope.launch {
            try {
                val payload = CreateLeaveRequestPayload(leaveType, startDate, endDate, reason)
                val response = RetrofitClient.apiService.createLeaveRequest("Bearer $token", payload)
                if (response.isSuccessful) {
                    Toast.makeText(this@LeaveActivity, "Leave request submitted", Toast.LENGTH_SHORT).show()
                    loadLeaveRequests(token)
                } else {
                    Toast.makeText(this@LeaveActivity, "Error submitting leave request", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this@LeaveActivity, "Error: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun showLogoutConfirmation() {
        AlertDialog.Builder(this)
            .setTitle("Confirm Logout")
            .setMessage("Are you sure you want to logout?")
            .setPositiveButton("Logout") { _, _ ->
                logoutUser()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun logoutUser() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        lifecycleScope.launch {
            try {
                RetrofitClient.apiService.logout("Bearer $token")
            } catch (e: Exception) {
                // Continue with logout
            } finally {
                getSharedPreferences("app_prefs", MODE_PRIVATE).edit().apply {
                    remove("auth_token")
                    remove("user_role")
                    apply()
                }

                Toast.makeText(this@LeaveActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@LeaveActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

