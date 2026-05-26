package com.example.mobileapp

import android.content.Intent
import android.os.Bundle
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
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch

class AdminLeaveActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var leaveContainer: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_admin_leave)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadLeaveRequests()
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
            onDashboard = { startActivity(Intent(this, AdminDashboardActivity::class.java)); finish() },
            onAttendance = { startActivity(Intent(this, AdminAttendanceActivity::class.java)); finish() },
            onLeave = { drawerLayout.closeDrawer(GravityCompat.START) },
            onProfile = { startActivity(Intent(this, AdminProfileActivity::class.java)); finish() },
            onSettings = { startActivity(Intent(this, AdminSettingsActivity::class.java)); finish() },
            onLogout = { showLogoutConfirmation() },
        )
    }

    private fun loadLeaveRequests() {
        lifecycleScope.launch {
            try {
                val messageView = TextView(this@AdminLeaveActivity)
                messageView.text = "All Employee Leave Requests"
                messageView.setTextColor(ContextCompat.getColor(this@AdminLeaveActivity, android.R.color.white))
                messageView.setPadding(10, 10, 10, 10)
                leaveContainer.addView(messageView)

                Toast.makeText(this@AdminLeaveActivity, "Leave requests loaded", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(this@AdminLeaveActivity, "Error loading leave requests: ${e.message}", Toast.LENGTH_SHORT).show()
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

                Toast.makeText(this@AdminLeaveActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@AdminLeaveActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

