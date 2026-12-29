const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => {
    navLinks.classList.toggle("open");
  });
}

async function loadWebsiteSettings() {
  try {
    const response = await fetch("/api/settings");
    const settings = await response.json();

    const elements = {
      tagline: settings.tagline,
      address: settings.address,
      footerAddress: settings.address,
      footerPhone: settings.phone,
      footerEmail: settings.email
    };

    for (const [id, value] of Object.entries(elements)) {
      const element = document.getElementById(id);
      if (element) element.textContent = value || "";
    }

    if (settings.announcementEnabled === "true") {
      const overlay = document.getElementById("announcementOverlay");

      if (overlay) {
        document.getElementById("announcementTitle").textContent = settings.announcementTitle;
        document.getElementById("announcementMessage").textContent = settings.announcementMessage;

        const button = document.getElementById("announcementButton");
        button.textContent = settings.announcementButton || "Learn More";
        button.href = settings.announcementLink || "inquiries.html";

        overlay.classList.add("show");
      }
    }
  } catch (error) {
    console.error("Could not load website information.");
  }
}

const closeAnnouncement = document.getElementById("announcementClose");

if (closeAnnouncement) {
  closeAnnouncement.addEventListener("click", () => {
    document.getElementById("announcementOverlay").classList.remove("show");
  });
}

loadWebsiteSettings();
