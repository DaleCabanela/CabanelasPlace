const reviewContainer = document.getElementById("reviews");
const reviewForm = document.getElementById("reviewForm");
const reviewStatus = document.getElementById("reviewStatus");

async function loadReviews() {
  try {
    const response = await fetch("/api/reviews");
    const reviews = await response.json();

    reviewContainer.innerHTML = "";

    if (!reviews.length) {
      reviewContainer.textContent = "No approved reviews yet. Be the first to share your experience!";
      return;
    }

    reviews.forEach(review => {
      const card = document.createElement("article");
      card.className = "review";

      const name = document.createElement("h3");
      name.textContent = review.name;

      const stars = document.createElement("div");
      stars.className = "stars";
      stars.textContent = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);

      const comment = document.createElement("p");
      comment.textContent = review.comment;

      card.append(name, stars, comment);
      reviewContainer.appendChild(card);
    });
  } catch (error) {
    reviewContainer.textContent = "Unable to load reviews.";
  }
}

reviewForm.addEventListener("submit", async event => {
  event.preventDefault();

  reviewStatus.textContent = "Submitting your review...";

  const data = {
    name: document.getElementById("reviewName").value.trim(),
    rating: Number(document.getElementById("rating").value),
    comment: document.getElementById("comment").value.trim()
  };

  try {
    const response = await fetch("/api/reviews", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not submit review.");
    }

    reviewStatus.textContent = result.message;
    reviewForm.reset();
  } catch (error) {
    reviewStatus.textContent = error.message;
  }
});

async function loadContactInformation() {
  try {
    const response = await fetch("/api/settings");
    const settings = await response.json();

    document.getElementById("contactAddress").textContent = settings.address || "";
    document.getElementById("contactPhone").textContent = settings.phone || "";
    document.getElementById("contactEmail").textContent = settings.email || "";
  } catch (error) {
    console.error("Could not load contact information.");
  }
}

loadReviews();
loadContactInformation();
