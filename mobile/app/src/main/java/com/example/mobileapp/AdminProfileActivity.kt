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

class AdminProfileActivity : AppCompatActivity() {

    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var profileContainer: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_admin_profile)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadAdminProfile(token)
    }

    private fun initializeViews() {
        navDashboard = findViewById(R.id.navDashboard)
        navAttendance = findViewById(R.id.navAttendance)
        navLeave = findViewById(R.id.navLeave)
        navProfile = findViewById(R.id.navProfile)
        navSettings = findViewById(R.id.navSettings)
        btnLogout = findViewById(R.id.btnLogout)
        profileContainer = findViewById(R.id.profileContainer)
    }

    private fun setupNavigation() {
        setActive(navProfile)

        navDashboard.setOnClickListener {
            startActivity(Intent(this, AdminDashboardActivity::class.java))
            finish()
        }

        navAttendance.setOnClickListener {
            startActivity(Intent(this, AdminAttendanceActivity::class.java))
            finish()
        }

        navLeave.setOnClickListener {
            startActivity(Intent(this, AdminLeaveActivity::class.java))
            finish()
        }

        navProfile.setOnClickListener {
            setActive(navProfile)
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

    private fun loadAdminProfile(token: String) {
        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.getUserProfile("Bearer $token")
                if (response.isSuccessful) {
                    val profile = response.body()
                    if (profile != null) {
                        profileContainer.removeAllViews()

                        val nameView = TextView(this@AdminProfileActivity)
                        nameView.text = "Name: ${profile.firstName} ${profile.lastName}"
                        nameView.setTextColor(ContextCompat.getColor(this@AdminProfileActivity, android.R.color.white))
                        nameView.textSize = 16f
                        nameView.setPadding(10, 10, 10, 10)
                        profileContainer.addView(nameView)

                        val emailView = TextView(this@AdminProfileActivity)
                        emailView.text = "Email: ${profile.email}"
                        emailView.setTextColor(ContextCompat.getColor(this@AdminProfileActivity, android.R.color.white))
                        emailView.textSize = 16f
                        emailView.setPadding(10, 10, 10, 10)
                        profileContainer.addView(emailView)

                        val roleView = TextView(this@AdminProfileActivity)
                        roleView.text = "Role: ${profile.role}"
                        roleView.setTextColor(ContextCompat.getColor(this@AdminProfileActivity, android.R.color.white))
                        roleView.textSize = 16f
                        roleView.setPadding(10, 10, 10, 10)
                        profileContainer.addView(roleView)
                    }
                }
            } catch (e: Exception) {
                Toast.makeText(this@AdminProfileActivity, "Error loading profile: ${e.message}", Toast.LENGTH_SHORT).show()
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

                Toast.makeText(this@AdminProfileActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@AdminProfileActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

