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

class AttendanceActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var attendanceContainer: LinearLayout
    private lateinit var btnClockIn: MaterialButton
    private lateinit var btnClockOut: MaterialButton
    private lateinit var btnBreakStart: MaterialButton
    private lateinit var btnBreakEnd: MaterialButton

    private var isClockedIn = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_attendance)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadAttendanceData(token)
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
        attendanceContainer = findViewById(R.id.attendanceContainer)
        btnClockIn = findViewById(R.id.btnClockIn)
        btnClockOut = findViewById(R.id.btnClockOut)
        btnBreakStart = findViewById(R.id.btnBreakStart)
        btnBreakEnd = findViewById(R.id.btnBreakEnd)
    }

    private fun setupNavigation() {
        DrawerNavigationHelper.bind(
            drawerLayout = drawerLayout,
            menuButton = btnMenu,
            activeItemId = "attendance",
            navDashboard = navDashboard,
            navAttendance = navAttendance,
            navLeave = navLeave,
            navProfile = navProfile,
            navSettings = navSettings,
            logoutButton = btnLogout,
            onDashboard = { startActivity(Intent(this, DashboardActivity::class.java)); finish() },
            onAttendance = { drawerLayout.closeDrawer(GravityCompat.START) },
            onLeave = { startActivity(Intent(this, LeaveActivity::class.java)); finish() },
            onProfile = { startActivity(Intent(this, ProfileActivity::class.java)); finish() },
            onSettings = { startActivity(Intent(this, SettingsActivity::class.java)); finish() },
            onLogout = { showLogoutConfirmation() },
        )

        btnClockIn.setOnClickListener {
            clockIn()
        }

        btnClockOut.setOnClickListener {
            clockOut()
        }

        btnBreakStart.setOnClickListener {
            startBreak()
        }

        btnBreakEnd.setOnClickListener {
            endBreak()
        }
    }


    private fun loadAttendanceData(token: String) {
        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.getAttendance("Bearer $token")
                if (response.isSuccessful) {
                    val attendanceResponse = response.body()
                    isClockedIn = attendanceResponse?.isClockedIn ?: false
                    updateClockButtons()

                    // Load attendance records
                    attendanceResponse?.records?.forEach { record ->
                        val recordView = TextView(this@AttendanceActivity)
                        recordView.text = "Clock In: ${record.clockIn ?: "N/A"}\nClock Out: ${record.clockOut ?: "N/A"}"
                        recordView.setTextColor(ContextCompat.getColor(this@AttendanceActivity, android.R.color.white))
                        recordView.setPadding(10, 10, 10, 10)
                        attendanceContainer.addView(recordView)
                    }
                }
            } catch (e: Exception) {
                Toast.makeText(this@AttendanceActivity, "Error loading attendance: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun clockIn() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) return

        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.clockIn("Bearer $token")
                if (response.isSuccessful) {
                    isClockedIn = true
                    updateClockButtons()
                    Toast.makeText(this@AttendanceActivity, "Clocked in successfully", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this@AttendanceActivity, "Already clocked in", Toast.LENGTH_SHORT).show()
                    isClockedIn = true
                    updateClockButtons()
                }
            } catch (e: Exception) {
                Toast.makeText(this@AttendanceActivity, "Error clocking in", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun clockOut() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) return

        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.clockOut("Bearer $token")
                if (response.isSuccessful) {
                    isClockedIn = false
                    updateClockButtons()
                    Toast.makeText(this@AttendanceActivity, "Clocked out successfully", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this@AttendanceActivity, "Error clocking out", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun startBreak() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) return

        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.breakStart("Bearer $token")
                if (response.isSuccessful) {
                    Toast.makeText(this@AttendanceActivity, "Break started", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this@AttendanceActivity, "Error starting break", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun endBreak() {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) return

        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.breakEnd("Bearer $token")
                if (response.isSuccessful) {
                    Toast.makeText(this@AttendanceActivity, "Break ended", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this@AttendanceActivity, "Error ending break", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun updateClockButtons() {
        btnClockIn.isEnabled = !isClockedIn
        btnClockOut.isEnabled = isClockedIn
        btnClockIn.alpha = if (isClockedIn) 0.5f else 1f
        btnClockOut.alpha = if (!isClockedIn) 0.5f else 1f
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

                Toast.makeText(this@AttendanceActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@AttendanceActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

