package com.example.mobileapp

import android.content.Intent
import android.os.Bundle
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.example.mobileapp.network.RetrofitClient
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch

class AdminAttendanceActivity : AppCompatActivity() {

    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var attendanceContainer: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_admin_attendance)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadAttendanceData()
    }

    private fun initializeViews() {
        navDashboard = findViewById(R.id.navDashboard)
        navAttendance = findViewById(R.id.navAttendance)
        navLeave = findViewById(R.id.navLeave)
        navProfile = findViewById(R.id.navProfile)
        navSettings = findViewById(R.id.navSettings)
        btnLogout = findViewById(R.id.btnLogout)
        attendanceContainer = findViewById(R.id.attendanceContainer)
    }

    private fun setupNavigation() {
        setActive(navAttendance)

        navDashboard.setOnClickListener {
            startActivity(Intent(this, AdminDashboardActivity::class.java))
            finish()
        }

        navAttendance.setOnClickListener {
            setActive(navAttendance)
        }

        navLeave.setOnClickListener {
            startActivity(Intent(this, AdminLeaveActivity::class.java))
            finish()
        }

        navProfile.setOnClickListener {
            startActivity(Intent(this, AdminProfileActivity::class.java))
            finish()
        }

        navSettings.setOnClickListener {
            startActivity(Intent(this, AdminSettingsActivity::class.java))
            finish()
        }

        btnLogout.setOnClickListener {
            showLogoutConfirmation()
        }
    }

    private fun setActive(activeView: TextView) {
        val navItems = listOf(navDashboard, navAttendance, navLeave, navProfile, navSettings)

        for (item in navItems) {
            item.setTextColor(ContextCompat.getColor(this, android.R.color.darker_gray))
            item.textSize = 14f
        }

        activeView.setTextColor(ContextCompat.getColor(this, R.color.purple_500))
        activeView.textSize = 15f
    }

    private fun loadAttendanceData() {
        lifecycleScope.launch {
            try {
                // For admin, you would fetch all users' attendance
                val messageView = TextView(this@AdminAttendanceActivity)
                messageView.text = "All Employee Attendance Records"
                messageView.setTextColor(ContextCompat.getColor(this@AdminAttendanceActivity, android.R.color.white))
                messageView.setPadding(10, 10, 10, 10)
                attendanceContainer.addView(messageView)

                Toast.makeText(this@AdminAttendanceActivity, "Attendance data loaded", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this@AdminAttendanceActivity, "Error loading attendance: ${e.message}", Toast.LENGTH_SHORT).show()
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

                Toast.makeText(this@AdminAttendanceActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@AdminAttendanceActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

