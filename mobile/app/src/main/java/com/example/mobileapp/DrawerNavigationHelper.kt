package com.example.mobileapp

import androidx.core.view.GravityCompat
import androidx.drawerlayout.widget.DrawerLayout
import android.view.View
import android.widget.TextView
import androidx.core.content.ContextCompat
import com.google.android.material.button.MaterialButton

object DrawerNavigationHelper {

    fun bind(
        drawerLayout: DrawerLayout,
        menuButton: View,
        activeItemId: String,
        navDashboard: TextView,
        navAttendance: TextView,
        navLeave: TextView,
        navProfile: TextView,
        navSettings: TextView,
        logoutButton: MaterialButton,
        onDashboard: () -> Unit,
        onAttendance: () -> Unit,
        onLeave: () -> Unit,
        onProfile: () -> Unit,
        onSettings: () -> Unit,
        onLogout: () -> Unit,
    ) {
        val navItems = linkedMapOf(
            "dashboard" to navDashboard,
            "attendance" to navAttendance,
            "leave" to navLeave,
            "profile" to navProfile,
            "settings" to navSettings,
        )

        fun closeDrawer() {
            if (drawerLayout.isDrawerOpen(GravityCompat.START)) {
                drawerLayout.closeDrawer(GravityCompat.START)
            }
        }

        fun setActive(id: String) {
            navItems.forEach { (_, view) ->
                view.setTextColor(ContextCompat.getColor(view.context, android.R.color.darker_gray))
                view.textSize = 14f
            }

            navItems[id]?.let { activeView ->
                activeView.setTextColor(ContextCompat.getColor(activeView.context, R.color.purple_500))
                activeView.textSize = 15f
            }
        }

        setActive(activeItemId)

        menuButton.setOnClickListener {
            drawerLayout.openDrawer(GravityCompat.START)
        }

        navDashboard.setOnClickListener {
            closeDrawer()
            onDashboard()
        }

        navAttendance.setOnClickListener {
            closeDrawer()
            onAttendance()
        }

        navLeave.setOnClickListener {
            closeDrawer()
            onLeave()
        }

        navProfile.setOnClickListener {
            closeDrawer()
            onProfile()
        }

        navSettings.setOnClickListener {
            closeDrawer()
            onSettings()
        }

        logoutButton.setOnClickListener {
            closeDrawer()
            onLogout()
        }
    }
}


