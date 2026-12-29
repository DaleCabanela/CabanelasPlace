const inquiryForm = document.getElementById("inquiryForm");
const inquiryStatus = document.getElementById("inquiryStatus");
const dateInput = document.getElementById("date");

if (dateInput) {
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];

  dateInput.min = localDate;
}

async function loadPrices() {
  try {
    const response = await fetch("/api/settings");
    const settings = await response.json();

    document.getElementById("dayPrice").textContent =
      "₱" + Number(settings.dayPrice || 0).toLocaleString("en-PH");

    document.getElementById("overnightPrice").textContent =
      "₱" + Number(settings.overnightPrice || 0).toLocaleString("en-PH");

    document.getElementById("eventPrice").textContent =
      "₱" + Number(settings.eventPrice || 0).toLocaleString("en-PH");
  } catch (error) {
    console.error("Could not load package prices.");
  }
}

document.querySelectorAll(".choose-package").forEach(button => {
  button.addEventListener("click", () => {
    document.getElementById("package").value = button.dataset.package;
    inquiryForm.scrollIntoView({ behavior: "smooth" });
  });
});

inquiryForm.addEventListener("submit", async event => {
  event.preventDefault();

  inquiryStatus.textContent = "Submitting your inquiry...";

  const data = {
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    package: document.getElementById("package").value,
    date: document.getElementById("date").value,
    guests: document.getElementById("guests").value,
    message: document.getElementById("message").value.trim()
  };

  try {
    const response = await fetch("/api/inquiries", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Submission failed.");
    }

    inquiryStatus.textContent = "Your inquiry has been submitted. We will contact you regarding availability.";
    inquiryForm.reset();
  } catch (error) {
    inquiryStatus.textContent = error.message + " Please try again.";
  }
});

loadPrices();
