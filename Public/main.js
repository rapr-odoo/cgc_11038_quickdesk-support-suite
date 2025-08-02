// frontend/js/main.js

// Basic template for filtering tickets (we’ll expand this)
document.addEventListener("DOMContentLoaded", () => {
  loadCategories();
  loadTickets();
});

function loadCategories() {
  // Fetch categories from backend and populate categoryFilter dropdown
}

function loadTickets() {
  const status = document.getElementById("statusFilter").value;
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortOption").value;
  const search = document.getElementById("searchInput").value;

  // Fetch tickets using fetch() and render them
}

function logout() {
  localStorage.removeItem("token");
  window.location.href = "login.html";
}
document.addEventListener("DOMContentLoaded", () => {
  if (window.location.pathname.includes("create-ticket.html")) {
    loadCategories();
    document.getElementById("ticketForm").addEventListener("submit", submitTicket);
  }
});

async function loadCategories() {
  const res = await fetch("http://localhost:5000/api/categories", {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`
    }
  });
  const data = await res.json();
  const categorySelect = document.getElementById("category");
  data.forEach(cat => {
    const option = document.createElement("option");
    option.value = cat.name;
    option.textContent = cat.name;
    categorySelect.appendChild(option);
  });
}

async function submitTicket(e) {
  e.preventDefault();
  const formData = new FormData();
  formData.append("subject", document.getElementById("subject").value);
  formData.append("description", document.getElementById("description").value);
  formData.append("category", document.getElementById("category").value);
  const file = document.getElementById("attachment").files[0];
  if (file) formData.append("attachment", file);

  const res = await fetch("http://localhost:5000/api/tickets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`
    },
    body: formData
  });

  if (res.ok) {
    alert("Ticket submitted successfully!");
    window.location.href = "dashboard-user.html";
  } else {
    alert("Failed to submit ticket.");
  }
}
// Ticket detail page
document.addEventListener("DOMContentLoaded", () => {
  if (window.location.pathname.includes("ticket-detail.html")) {
    const urlParams = new URLSearchParams(window.location.search);
    const ticketId = urlParams.get("id");

    if (ticketId) {
      loadTicketDetail(ticketId);
      loadComments(ticketId);

      document.getElementById("commentForm").addEventListener("submit", (e) => {
        e.preventDefault();
        postComment(ticketId);
      });
    }
  }
});

async function loadTicketDetail(id) {
  const res = await fetch(`http://localhost:5000/api/tickets/${id}`, {
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });
  const ticket = await res.json();

  document.getElementById("ticketContainer").innerHTML = `
    <div class="card">
      <div class="card-body">
        <h4 class="card-title">${ticket.subject}</h4>
        <p class="card-text">${ticket.description}</p>
        <p>
          <strong>Category:</strong> ${ticket.category} <br/>
          <strong>Status:</strong> <span class="badge bg-info">${ticket.status}</span>
        </p>
        <div>
          <button class="btn btn-outline-success btn-sm me-2" onclick="voteTicket('${id}', 'upvote')">
            👍 Upvote (${ticket.upvotes})
          </button>
          <button class="btn btn-outline-danger btn-sm" onclick="voteTicket('${id}', 'downvote')">
            👎 Downvote (${ticket.downvotes})
          </button>
        </div>
      </div>
    </div>
  `;
}

async function loadComments(ticketId) {
  const res = await fetch(`http://localhost:5000/api/tickets/${ticketId}/comments`, {
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });
  const comments = await res.json();
  const list = document.getElementById("commentList");
  list.innerHTML = "";

  comments.forEach(comment => {
    const li = document.createElement("li");
    li.className = "list-group-item";
    li.innerHTML = `
      <strong>${comment.user.name}</strong> <small class="text-muted">(${new Date(comment.createdAt).toLocaleString()})</small>
      <p>${comment.text}</p>
    `;
    list.appendChild(li);
  });
}

async function postComment(ticketId) {
  const text = document.getElementById("commentText").value;
  const res = await fetch(`http://localhost:5000/api/tickets/${ticketId}/comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`
    },
    body: JSON.stringify({ text })
  });

  if (res.ok) {
    document.getElementById("commentText").value = "";
    loadComments(ticketId);
  } else {
    alert("Failed to post comment");
  }
}

async function voteTicket(ticketId, type) {
  const res = await fetch(`http://localhost:5000/api/tickets/${ticketId}/vote`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`
    },
    body: JSON.stringify({ type })
  });

  if (res.ok) {
    loadTicketDetail(ticketId); // refresh vote count
  }
}
// Load all tickets for agent
document.addEventListener("DOMContentLoaded", () => {
  if (window.location.pathname.includes("dashboard-agent.html")) {
    loadCategories();
    loadAgentTickets();

    document.getElementById("statusFilter").addEventListener("change", loadAgentTickets);
    document.getElementById("categoryFilter").addEventListener("change", loadAgentTickets);
    document.getElementById("sortOption").addEventListener("change", loadAgentTickets);
    document.getElementById("searchInput").addEventListener("input", loadAgentTickets);
  }
});

async function loadAgentTickets() {
  const status = document.getElementById("statusFilter").value;
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortOption").value;
  const search = document.getElementById("searchInput").value;

  const query = new URLSearchParams({ status, category, sort, search }).toString();

  const res = await fetch(`http://localhost:5000/api/tickets?${query}`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`
    }
  });

  const tickets = await res.json();
  renderAgentTickets(tickets);
}

function renderAgentTickets(tickets) {
  const ticketList = document.getElementById("ticketList");
  ticketList.innerHTML = '';

  tickets.forEach(ticket => {
    const card = document.createElement("div");
    card.className = "col-md-6";

    card.innerHTML = `
      <div class="card shadow-sm border">
        <div class="card-body">
          <h5 class="card-title">${ticket.subject}</h5>
          <p class="card-text text-muted">
            Category: <strong>${ticket.category}</strong> |
            Status: <span class="badge bg-${getStatusColor(ticket.status)}">${ticket.status}</span>
          </p>
          <p class="small text-muted">Last updated: ${new Date(ticket.updatedAt).toLocaleString()}</p>
          <a href="ticket-detail.html?id=${ticket._id}" class="btn btn-sm btn-primary">View</a>
          ${ticket.status !== "Closed" ? `
            <select class="form-select form-select-sm d-inline-block w-auto ms-2" onchange="updateTicketStatus('${ticket._id}', this.value)">
              <option selected disabled>Change status</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>` : ''}
        </div>
      </div>
    `;
    ticketList.appendChild(card);
  });
}

async function updateTicketStatus(ticketId, newStatus) {
  const res = await fetch(`http://localhost:5000/api/tickets/${ticketId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`
    },
    body: JSON.stringify({ status: newStatus })
  });

  if (res.ok) {
    loadAgentTickets();
  } else {
    alert("Failed to update ticket status");
  }
}
document.addEventListener("DOMContentLoaded", () => {
  if (window.location.pathname.includes("admin-panel.html")) {
    loadUsers();
    loadAdminCategories();

    document.getElementById("categoryForm").addEventListener("submit", addCategory);
  }
});

async function loadUsers() {
  const res = await fetch("http://localhost:5000/api/users", {
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });
  const users = await res.json();
  const tbody = document.getElementById("userTableBody");
  tbody.innerHTML = "";

  users.forEach(user => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${user.name}</td>
      <td>${user.email}</td>
      <td>${user.role}</td>
      <td>
        <select class="form-select form-select-sm" onchange="changeUserRole('${user._id}', this.value)">
          <option disabled selected>Change Role</option>
          <option value="end_user">End User</option>
          <option value="agent">Agent</option>
          <option value="admin">Admin</option>
        </select>
      </td>
    `;
    tbody.appendChild(row);
  });
}

async function changeUserRole(userId, role) {
  const res = await fetch(`http://localhost:5000/api/users/${userId}/role`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`
    },
    body: JSON.stringify({ role })
  });

  if (res.ok) {
    alert("Role updated");
    loadUsers();
  } else {
    alert("Failed to update role");
  }
}

async function loadAdminCategories() {
  const res = await fetch("http://localhost:5000/api/categories", {
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });
  const categories = await res.json();
  const list = document.getElementById("categoryList");
  list.innerHTML = "";

  categories.forEach(cat => {
    const li = document.createElement("li");
    li.className = "list-group-item d-flex justify-content-between align-items-center";
    li.innerHTML = `
      ${cat.name}
      <button class="btn btn-sm btn-danger" onclick="deleteCategory('${cat._id}')">Delete</button>
    `;
    list.appendChild(li);
  });
}

async function addCategory(e) {
  e.preventDefault();
  const name = document.getElementById("newCategory").value;
  const res = await fetch("http://localhost:5000/api/categories", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token")}`
    },
    body: JSON.stringify({ name })
  });

  if (res.ok) {
    document.getElementById("newCategory").value = "";
    loadAdminCategories();
  } else {
    alert("Failed to add category");
  }
}

async function deleteCategory(id) {
  const res = await fetch(`http://localhost:5000/api/categories/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
  });

  if (res.ok) {
    loadAdminCategories();
  } else {
    alert("Failed to delete");
  }
}



