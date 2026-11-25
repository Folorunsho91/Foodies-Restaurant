// MOBILE NAV FUNCTIONALITY
const btnNavEl = document.querySelector(".btn-mobile-nav");
const headerEl = document.querySelector(".header");

btnNavEl.addEventListener("click", function() {
    headerEl.classList.toggle("nav-open");
});

// SMOOTH SCROLLING ANIMATION
const allLinks = document.querySelectorAll("a:link");

allLinks.forEach(function (link) {
  link.addEventListener("click", function (e) {
    e.preventDefault(); 
    const href = link.getAttribute("href");

    // Scroll back to top
    if (href === "#") {
      window.scrollTo({
        top: 0,
        behaviour: "smooth",
      });
    }

    // Scroll to other links
    if (href !== "#" && href.startsWith("#")) {
      const sectionEl = document.querySelector(href);
      sectionEl.scrollIntoView({ behaviour: "smooth" });
    }

    // Close mobile nav
    if (link.classList.contains("main-nav-link")) {
      headerEl.classList.toggle("nav-open");
    }
  });
});

// STICKY NAV
const sectionHeroEl = document.querySelector(".section-hero");

const obs = new IntersectionObserver(function (entries) {
  const ent = entries[0];
  console.log(ent);

  if (ent.isIntersecting === false) {
    document.body.classList.add("sticky");
  }

  if (ent.isIntersecting === true) {
    document.body.classList.remove("sticky");
  }
},
{
    // In the viewport
    root: null,
    threshold: 0,
    rootMargin: "-80px",
}
);
obs.observe(sectionHeroEl);

// Fixing flexbox gap property missing in some Safari versions
function checkFlexGap() {
  var flex = document.createElement("div");
  flex.style.display = "flex";
  flex.style.flexDirection = "column";
  flex.style.rowGap = "1px";

  flex.appendChild(document.createElement("div"));
  flex.appendChild(document.createElement("div"));

  document.body.appendChild(flex);
  var isSupported = flex.scrollHeight === 1;
  flex.parentNode.removeChild(flex);
  console.log(isSupported);

  if (!isSupported) document.body.classList.add("no-flexbox-gap");
}
checkFlexGap();

// SIGNUP FORM
const signupForm = document.querySelector(".cta-form");
const signupMessage = document.querySelector(".form-message");

signupForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const submitButton = signupForm.querySelector('button[type="submit"]');
  const formData = new FormData(signupForm);
  const payload = {
    fullName: formData.get("full-name"),
    email: formData.get("email"),
    referralSource: formData.get("select-where"),
  };

  signupMessage.hidden = false;
  signupMessage.textContent = "Submitting your signup...";
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/signups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Your signup could not be submitted.");
    }

    signupMessage.textContent = result.message;
    signupForm.reset();
  } catch (error) {
    signupMessage.textContent =
      error instanceof TypeError
        ? "Unable to reach the server. Please try again."
        : error.message;
  } finally {
    submitButton.disabled = false;
  }
});

// Admin logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/admin/logout", {
      method: "POST"
    });

    if (response.ok) {
      window.location.href = "/admin";
    }
  } catch (error) {
    alert("Unable to log out. Please try again.");
  }
});