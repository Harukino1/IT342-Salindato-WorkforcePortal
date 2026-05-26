package com.example.mobileapp

import android.content.Intent
import android.os.Bundle
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.Switch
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

class AdminSettingsActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var settingsContainer: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_admin_settings)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadSettings()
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
        settingsContainer = findViewById(R.id.settingsContainer)
    }

    private fun setupNavigation() {
        DrawerNavigationHelper.bind(
            drawerLayout = drawerLayout,
            menuButton = btnMenu,
            activeItemId = "settings",
            navDashboard = navDashboard,
            navAttendance = navAttendance,
            navLeave = navLeave,
            navProfile = navProfile,
            navSettings = navSettings,
            logoutButton = btnLogout,
            onDashboard = { startActivity(Intent(this, AdminDashboardActivity::class.java)); finish() },
            onAttendance = { startActivity(Intent(this, AdminAttendanceActivity::class.java)); finish() },
            onLeave = { startActivity(Intent(this, AdminLeaveActivity::class.java)); finish() },
            onProfile = { startActivity(Intent(this, AdminProfileActivity::class.java)); finish() },
            onSettings = { drawerLayout.closeDrawer(GravityCompat.START) },
            onLogout = { showLogoutConfirmation() },
        )
    }

    private fun loadSettings() {
        settingsContainer.removeAllViews()

        val prefs = getSharedPreferences("app_prefs", MODE_PRIVATE)

        // System Monitoring
        val monitorLayout = LinearLayout(this)
        monitorLayout.orientation = LinearLayout.HORIZONTAL
        monitorLayout.layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(0, 8, 0, 8) }

        val monitorText = TextView(this)
        monitorText.text = "System Monitoring"
        monitorText.setTextColor(ContextCompat.getColor(this, android.R.color.white))
        monitorText.textSize = 16f
        monitorText.layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        monitorLayout.addView(monitorText)

        val monitorSwitch = Switch(this)
        monitorSwitch.isChecked = prefs.getBoolean("system_monitoring", true)
        monitorSwitch.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean("system_monitoring", isChecked).apply()
            Toast.makeText(this, if (isChecked) "System monitoring enabled" else "System monitoring disabled", Toast.LENGTH_SHORT).show()
        }
        monitorLayout.addView(monitorSwitch)
        settingsContainer.addView(monitorLayout)

        // Email Reports
        val emailLayout = LinearLayout(this)
        emailLayout.orientation = LinearLayout.HORIZONTAL
        emailLayout.layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { setMargins(0, 8, 0, 8) }

        val emailText = TextView(this)
        emailText.text = "Send Email Reports"
        emailText.setTextColor(ContextCompat.getColor(this, android.R.color.white))
        emailText.textSize = 16f
        emailText.layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        emailLayout.addView(emailText)

        val emailSwitch = Switch(this)
        emailSwitch.isChecked = prefs.getBoolean("email_reports", true)
        emailSwitch.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean("email_reports", isChecked).apply()
            Toast.makeText(this, if (isChecked) "Email reports enabled" else "Email reports disabled", Toast.LENGTH_SHORT).show()
        }
        emailLayout.addView(emailSwitch)
        settingsContainer.addView(emailLayout)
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

                Toast.makeText(this@AdminSettingsActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@AdminSettingsActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

