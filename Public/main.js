// main.js - Handles login and role-based redirection

// Wait for the DOM to load before running any logic
document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.getElementById("loginForm");

  if (loginForm) {
    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      const email = document.getElementById("email").value;
      const password = document.getElementById("password").value;

      try {
        const res = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });

        const data = await res.json();

        if (res.ok) {
          localStorage.setItem("token", data.token);

          // Decode JWT payload to extract role
          const payload = JSON.parse(atob(data.token.split(".")[1]));
          const role = payload.role;

          if (role === "admin") {
            window.location.href = "/admin-panel.html";
          } else if (role === "agent") {
            window.location.href = "/dashboard-agent.html";
          } else {
            window.location.href = "/dashboard-user.html";
          }
        } else {
          alert(data.error || "Login failed");
        }
      } catch (err) {
        console.error("Login error:", err);
        alert("Something went wrong during login.");
      }
    });
  }

  // Logout handler (optional)
  const logoutBtn = document.getElementById("logoutBtn") || document.querySelector("button[onclick='logout()']");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
  }
});

// Logout function
function logout() {
  localStorage.removeItem("token");
  window.location.href = "/login.html";
}
