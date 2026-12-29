const loginSection = document.getElementById("loginSection");
const dashboard = document.getElementById("dashboard");
const loginStatus = document.getElementById("loginStatus");

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Something went wrong.");
  }

  return result;
}

document.getElementById("requestCodeForm").addEventListener("submit", async event => {
  event.preventDefault();

  loginStatus.textContent = "Sending verification code...";

  try {
    await api("/api/admin/request-code", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("adminEmail").value.trim()
      })
    });

    loginStatus.textContent = "Code sent. Check your email.";
    document.getElementById("verifyCodeForm").classList.remove("hidden");
  } catch (error) {
    loginStatus.textContent = error.message;
  }
});

document.getElementById("verifyCodeForm").addEventListener("submit", async event => {
  event.preventDefault();

  loginStatus.textContent = "Verifying...";

  try {
    await api("/api/admin/verify-code", {
      method: "POST",
      body: JSON.stringify({
        code: document.getElementById("adminCode").value.trim()
      })
    });

    showDashboard();
  } catch (error) {
    loginStatus.textContent = error.message;
  }
});

async function checkLogin() {
  try {
    const result = await api("/api/admin/check");

    if (result.authenticated) {
      showDashboard();
    }
  } catch (error) {
    console.error(error);
  }
}

function showDashboard() {
  loginSection.classList.add("hidden");
  dashboard.classList.remove("hidden");
  loadDashboard();
}

document.getElementById("logoutButton").addEventListener("click", async () => {
  try {
    await api("/api/admin/logout", {
      method: "POST"
    });

    location.reload();
  } catch (error) {
    alert(error.message);
  }
});

document.querySelectorAll(".admin-tabs button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".admin-tabs button").forEach(item => {
      item.classList.remove("active");
    });

    document.querySelectorAll(".admin-section").forEach(section => {
      section.classList.add("hidden");
    });

    button.classList.add("active");
    document.getElementById(button.dataset.tab).classList.remove("hidden");
  });
});

async function loadDashboard() {
  await Promise.all([
    loadBookings(),
    loadSettings(),
    loadAdminReviews()
  ]);
}

async function loadBookings() {
  try {
    const bookings = await api("/api/admin/inquiries");

    document.getElementById("totalInquiries").textContent = bookings.length;
    document.getElementById("pendingInquiries").textContent =
      bookings.filter(item => item.status === "Pending").length;
    document.getElementById("confirmedInquiries").textContent =
      bookings.filter(item => item.status === "Confirmed").length;

    const container = document.getElementById("bookingList");
    container.innerHTML = "";

    if (!bookings.length) {
      container.textContent = "No inquiries received yet.";
    }

    bookings.forEach(booking => {
      const item = document.createElement("div");
      item.className = "admin-item";

      const title = document.createElement("h3");
      title.textContent = booking.name;

      const details = document.createElement("p");
      details.textContent =
        `${booking.package} | ${booking.date} | ${booking.guests} guest(s)`;

      const contact = document.createElement("p");
      contact.textContent =
        `${booking.email} | ${booking.phone || "No phone number"}`;

      const message = document.createElement("p");
      message.textContent = booking.message || "No additional details.";

      const status = document.createElement("p");
      status.textContent = `Status: ${booking.status}`;

      const actions = document.createElement("div");
      actions.className = "admin-actions";

      ["Confirmed", "Pending", "Declined"].forEach(value => {
        const button = document.createElement("button");
        button.textContent = value;

        button.addEventListener("click", async () => {
          try {
            await api(`/api/admin/inquiries/${booking.id}`, {
              method: "PATCH",
              body: JSON.stringify({ status: value })
            });

            loadBookings();
          } catch (error) {
            alert(error.message);
          }
        });

        actions.appendChild(button);
      });

      item.append(title, details, contact, message, status, actions);
      container.appendChild(item);
    });
  } catch (error) {
    document.getElementById("bookingList").textContent = error.message;
  }
}

async function loadSettings() {
  try {
    const settings = await api("/api/settings");

    document.getElementById("dayPriceInput").value = settings.dayPrice || 0;
    document.getElementById("overnightPriceInput").value = settings.overnightPrice || 0;
    document.getElementById("eventPriceInput").value = settings.eventPrice || 0;

    document.getElementById("announcementEnabled").value = settings.announcementEnabled;
    document.getElementById("announcementTitleInput").value = settings.announcementTitle || "";
    document.getElementById("announcementMessageInput").value = settings.announcementMessage || "";
    document.getElementById("announcementButtonInput").value = settings.announcementButton || "";
    document.getElementById("announcementLinkInput").value = settings.announcementLink || "";

    document.getElementById("siteName").value = settings.name || "";
    document.getElementById("siteTagline").value = settings.tagline || "";
    document.getElementById("siteAddress").value = settings.address || "";
    document.getElementById("sitePhone").value = settings.phone || "";
    document.getElementById("siteEmail").value = settings.email || "";
  } catch (error) {
    console.error(error);
  }
}

document.getElementById("pricingForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await api("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        dayPrice: document.getElementById("dayPriceInput").value,
        overnightPrice: document.getElementById("overnightPriceInput").value,
        eventPrice: document.getElementById("eventPriceInput").value
      })
    });

    document.getElementById("pricingStatus").textContent = "Prices updated successfully.";
  } catch (error) {
    document.getElementById("pricingStatus").textContent = error.message;
  }
});

document.getElementById("announcementForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await api("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        announcementEnabled: document.getElementById("announcementEnabled").value,
        announcementTitle: document.getElementById("announcementTitleInput").value,
        announcementMessage: document.getElementById("announcementMessageInput").value,
        announcementButton: document.getElementById("announcementButtonInput").value,
        announcementLink: document.getElementById("announcementLinkInput").value
      })
    });

    document.getElementById("announcementStatus").textContent = "Announcement saved.";
  } catch (error) {
    document.getElementById("announcementStatus").textContent = error.message;
  }
});

document.getElementById("informationForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await api("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        name: document.getElementById("siteName").value,
        tagline: document.getElementById("siteTagline").value,
        address: document.getElementById("siteAddress").value,
        phone: document.getElementById("sitePhone").value,
        email: document.getElementById("siteEmail").value
      })
    });

    document.getElementById("informationStatus").textContent = "Website information saved.";
  } catch (error) {
    document.getElementById("informationStatus").textContent = error.message;
  }
});

async function loadAdminReviews() {
  try {
    const reviews = await api("/api/admin/reviews");

    document.getElementById("pendingReviews").textContent =
      reviews.filter(item => item.status === "Pending").length;

    const container = document.getElementById("reviewList");
    container.innerHTML = "";

    if (!reviews.length) {
      container.textContent = "No reviews submitted yet.";
    }

    reviews.forEach(review => {
      const item = document.createElement("div");
      item.className = "admin-item";

      const title = document.createElement("h3");
      title.textContent = `${review.name} - ${review.rating}/5`;

      const comment = document.createElement("p");
      comment.textContent = review.comment;

      const status = document.createElement("p");
      status.textContent = `Status: ${review.status}`;

      const actions = document.createElement("div");
      actions.className = "admin-actions";

      ["Approved", "Pending", "Rejected"].forEach(value => {
        const button = document.createElement("button");
        button.textContent = value;

        button.addEventListener("click", async () => {
          try {
            await api(`/api/admin/reviews/${review.id}`, {
              method: "PATCH",
              body: JSON.stringify({ status: value })
            });

            loadAdminReviews();
          } catch (error) {
            alert(error.message);
          }
        });

        actions.appendChild(button);
      });

      item.append(title, comment, status, actions);
      container.appendChild(item);
    });
  } catch (error) {
    document.getElementById("reviewList").textContent = error.message;
  }
}

checkLogin();
