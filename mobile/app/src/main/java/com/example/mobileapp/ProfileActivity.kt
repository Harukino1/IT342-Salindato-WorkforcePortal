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
import com.example.mobileapp.network.model.UserProfile
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.launch

class ProfileActivity : AppCompatActivity() {

    private lateinit var drawerLayout: DrawerLayout
    private lateinit var btnMenu: ImageButton
    private lateinit var navDashboard: TextView
    private lateinit var navAttendance: TextView
    private lateinit var navLeave: TextView
    private lateinit var navProfile: TextView
    private lateinit var navSettings: TextView
    private lateinit var btnLogout: MaterialButton
    private lateinit var profileContainer: LinearLayout
    private lateinit var btnEditProfile: MaterialButton

    private var currentProfile: UserProfile? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_profile)

        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) {
            startActivity(Intent(this, LoginActivity::class.java))
            finish()
            return
        }

        initializeViews()
        setupNavigation()
        loadUserProfile(token)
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
        profileContainer = findViewById(R.id.profileContainer)
        btnEditProfile = findViewById(R.id.btnEditProfile)
    }

    private fun setupNavigation() {
        DrawerNavigationHelper.bind(
            drawerLayout = drawerLayout,
            menuButton = btnMenu,
            activeItemId = "profile",
            navDashboard = navDashboard,
            navAttendance = navAttendance,
            navLeave = navLeave,
            navProfile = navProfile,
            navSettings = navSettings,
            logoutButton = btnLogout,
            onDashboard = { startActivity(Intent(this, DashboardActivity::class.java)); finish() },
            onAttendance = { startActivity(Intent(this, AttendanceActivity::class.java)); finish() },
            onLeave = { startActivity(Intent(this, LeaveActivity::class.java)); finish() },
            onProfile = { drawerLayout.closeDrawer(GravityCompat.START) },
            onSettings = { startActivity(Intent(this, SettingsActivity::class.java)); finish() },
            onLogout = { showLogoutConfirmation() },
        )

        btnEditProfile.setOnClickListener {
            if (currentProfile != null) {
                showEditProfileDialog()
            }
        }
    }


    private fun loadUserProfile(token: String) {
        lifecycleScope.launch {
            try {
                val response = RetrofitClient.apiService.getUserProfile("Bearer $token")
                if (response.isSuccessful) {
                    val profile = response.body()
                    if (profile != null) {
                        currentProfile = profile
                        displayProfile(profile)
                    }
                }
            } catch (e: Exception) {
                Toast.makeText(this@ProfileActivity, "Error loading profile: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun displayProfile(profile: UserProfile) {
        profileContainer.removeAllViews()

        val nameView = TextView(this)
        nameView.text = "Name: ${profile.firstName} ${profile.lastName}"
        nameView.setTextColor(ContextCompat.getColor(this, android.R.color.white))
        nameView.textSize = 16f
        nameView.setPadding(10, 10, 10, 10)
        profileContainer.addView(nameView)

        val emailView = TextView(this)
        emailView.text = "Email: ${profile.email}"
        emailView.setTextColor(ContextCompat.getColor(this, android.R.color.white))
        emailView.textSize = 16f
        emailView.setPadding(10, 10, 10, 10)
        profileContainer.addView(emailView)

        val roleView = TextView(this)
        roleView.text = "Role: ${profile.role}"
        roleView.setTextColor(ContextCompat.getColor(this, android.R.color.white))
        roleView.textSize = 16f
        roleView.setPadding(10, 10, 10, 10)
        profileContainer.addView(roleView)

        if (!profile.departmentName.isNullOrEmpty()) {
            val deptView = TextView(this)
            deptView.text = "Department: ${profile.departmentName}"
            deptView.setTextColor(ContextCompat.getColor(this, android.R.color.white))
            deptView.textSize = 16f
            deptView.setPadding(10, 10, 10, 10)
            profileContainer.addView(deptView)
        }

        if (!profile.phoneNumber.isNullOrEmpty()) {
            val phoneView = TextView(this)
            phoneView.text = "Phone: ${profile.phoneNumber}"
            phoneView.setTextColor(ContextCompat.getColor(this, android.R.color.white))
            phoneView.textSize = 16f
            phoneView.setPadding(10, 10, 10, 10)
            profileContainer.addView(phoneView)
        }
    }

    private fun showEditProfileDialog() {
        val profile = currentProfile ?: return

        val dialogView = LinearLayout(this)
        dialogView.orientation = LinearLayout.VERTICAL
        dialogView.setPadding(20, 20, 20, 20)

        val firstNameInput = EditText(this)
        firstNameInput.setText(profile.firstName)
        firstNameInput.hint = "First Name"
        firstNameInput.setPadding(10, 10, 10, 10)
        dialogView.addView(firstNameInput)

        val lastNameInput = EditText(this)
        lastNameInput.setText(profile.lastName)
        lastNameInput.hint = "Last Name"
        lastNameInput.setPadding(10, 10, 10, 10)
        dialogView.addView(lastNameInput)

        val phoneInput = EditText(this)
        phoneInput.setText(profile.phoneNumber)
        phoneInput.hint = "Phone Number"
        phoneInput.setPadding(10, 10, 10, 10)
        dialogView.addView(phoneInput)

        AlertDialog.Builder(this)
            .setTitle("Edit Profile")
            .setView(dialogView)
            .setPositiveButton("Save") { _, _ ->
                updateProfile(firstNameInput.text.toString(), lastNameInput.text.toString(), phoneInput.text.toString())
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    private fun updateProfile(firstName: String, lastName: String, phoneNumber: String) {
        val token = getSharedPreferences("app_prefs", MODE_PRIVATE)
            .getString("auth_token", null)

        if (token == null) return

        lifecycleScope.launch {
            try {
                val updatedProfile = currentProfile?.copy(
                    firstName = firstName,
                    lastName = lastName,
                    phoneNumber = phoneNumber
                ) ?: return@launch

                val response = RetrofitClient.apiService.updateUserProfile("Bearer $token", updatedProfile)
                if (response.isSuccessful) {
                    currentProfile = response.body()
                    displayProfile(currentProfile!!)
                    Toast.makeText(this@ProfileActivity, "Profile updated successfully", Toast.LENGTH_SHORT).show()
                } else {
                    Toast.makeText(this@ProfileActivity, "Error updating profile", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                Toast.makeText(this@ProfileActivity, "Error: ${e.message}", Toast.LENGTH_SHORT).show()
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

                Toast.makeText(this@ProfileActivity, "Logged out", Toast.LENGTH_SHORT).show()
                startActivity(Intent(this@ProfileActivity, LoginActivity::class.java))
                finish()
            }
        }
    }
}

