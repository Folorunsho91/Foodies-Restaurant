// MOBILE NAV FUNCTIONALITY
const btnNavEl = document.querySelector(".btn-mobile-nav");
const headerEl = document.querySelector(".header");

if (btnNavEl && headerEl) {
  btnNavEl.addEventListener("click", function () {
    headerEl.classList.toggle("nav-open");
  });
}

// SMOOTH SCROLLING ANIMATION
const allLinks = document.querySelectorAll("a:link");

allLinks.forEach(function (link) {
  link.addEventListener("click", function (e) {
    const href = link.getAttribute("href");

    // Only handle links pointing to sections on the same page
    if (href && href.startsWith("#")) {
      e.preventDefault();

      if (href === "#") {
        window.scrollTo({
          top: 0,
          behavior: "smooth",
        });
      } else {
        const sectionEl = document.querySelector(href);

        if (sectionEl) {
          sectionEl.scrollIntoView({
            behavior: "smooth",
          });
        }
      }
    }

    // Close mobile navigation
    if (link.classList.contains("main-nav-link") && headerEl) {
      headerEl.classList.remove("nav-open");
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
  password: formData.get("password"),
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

// Redirect the newly registered customer to their account
window.location.href = "/dashboard";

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
const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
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
}


// LOAD PUBLIC MEALS FROM MONGODB
async function loadPublicMeals() {
  const mealsGrid = document.getElementById("publicMealsGrid");

  if (!mealsGrid) return;

  try {
    const response = await fetch("/api/meals");
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error("Unable to load meals.");
    }

    // Remove the existing static meal cards
    mealsGrid.replaceChildren();

    if (!result.meals || result.meals.length === 0) {
      const message = document.createElement("p");
      message.textContent = "Our meals will be available soon.";
      mealsGrid.appendChild(message);
      return;
    }

    result.meals.forEach((meal) => {
      const mealCard = document.createElement("div");
      mealCard.className = "meal";

      const mealImage = document.createElement("img");
      mealImage.src = meal.image;
      mealImage.alt = meal.name;
      mealImage.className = "meal-img";

      const mealContent = document.createElement("div");
      mealContent.className = "meal-content";

      const mealTags = document.createElement("div");
      mealTags.className = "meal-tags";

      (Array.isArray(meal.tags) ? meal.tags : []).forEach((tag) => {
        const tagElement = document.createElement("span");
        const tagClass = String(tag)
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9-]/g, "-");

        tagElement.className = `tag tag-${tagClass}`;
        tagElement.textContent = tag;

        mealTags.appendChild(tagElement);
      });

     const mealTitle = document.createElement("p");
mealTitle.className = "meal-title";
mealTitle.textContent = meal.name;

// MEAL DESCRIPTION
const mealDescription = document.createElement("p");
mealDescription.className = "meal-description";
mealDescription.textContent = meal.description || "";

// MEAL PRICES
const mealPrices = document.createElement("div");
mealPrices.className = "meal-prices";

const nairaPrice = document.createElement("span");
nairaPrice.textContent = `₦${Number(meal.priceNGN).toLocaleString("en-NG")}`;

const dollarPrice = document.createElement("span");
dollarPrice.textContent = `$${Number(meal.priceUSD).toFixed(2)}`;

mealPrices.appendChild(nairaPrice);
mealPrices.appendChild(dollarPrice);

      mealContent.appendChild(mealTags);
mealContent.appendChild(mealTitle);
mealContent.appendChild(mealDescription);
mealContent.appendChild(mealPrices);

// ORDER NOW BUTTON
const orderButton = document.createElement("button");
orderButton.className = "btn btn--full";
orderButton.textContent = "Order Now";

orderButton.addEventListener("click", () => {
  addToCart(meal);
});

// Add button to meal card
mealContent.appendChild(orderButton);
      mealCard.appendChild(mealImage);
      mealCard.appendChild(mealContent);

      mealsGrid.appendChild(mealCard);
    });

  } catch (error) {
    console.error("Error loading public meals:", error);

    mealsGrid.replaceChildren();

    const message = document.createElement("p");
    message.textContent = "Unable to load meals. Please try again later.";
    mealsGrid.appendChild(message);
  }
}

loadPublicMeals();

// FOODIES SHOPPING CART
let shoppingCart = JSON.parse(
    sessionStorage.getItem("foodiesCart") || "[]"
);

// LOAD ACTIVE FOODIES BRANCHES
async function loadCheckoutBranches() {
  const branchSelect = document.getElementById("checkoutBranch");

  if (!branchSelect) return;

  try {
    const response = await fetch("/api/branches");
    const result = await response.json();

    if (!response.ok) {
      throw new Error("Unable to load Foodies branches.");
    }

    if (!result.success) {
  throw new Error(result.message || "Unable to load branches.");
}

const branches = result.branches || [];

    branchSelect.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose your preferred branch";
    branchSelect.appendChild(placeholder);

   branches
  branches.forEach(branch => {
    const option = document.createElement("option");
    option.value = branch._id;
    option.textContent = branch.branchName;
    branchSelect.appendChild(option);
});

  } catch (error) {
    console.error("Branch loading error:", error);
  }
}

loadCheckoutBranches();

// DISPLAY SHOPPING CART
function displayCart() {
  sessionStorage.setItem(
    "foodiesCart",
    JSON.stringify(shoppingCart)
);
  const cartItems = document.getElementById("cartItems");
  const cartTotal = document.getElementById("cartTotal");

  if (!cartItems || !cartTotal) return;

  cartItems.replaceChildren();

  if (shoppingCart.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.textContent = "Your cart is currently empty.";
    cartItems.appendChild(emptyMessage);
    cartTotal.textContent = "₦0";
    return;
  }

  let total = 0;

  shoppingCart.forEach((item) => {
    total += item.priceNGN * item.quantity;

    const itemRow = document.createElement("div");
    itemRow.className = "cart-item";

    const itemName = document.createElement("p");
    itemName.textContent = item.name;
const quantityControls = document.createElement("div");
quantityControls.className = "quantity-controls";
const decreaseButton = document.createElement("button");
decreaseButton.textContent = "−";
decreaseButton.type = "button";
decreaseButton.addEventListener("click", () => {
  updateCartQuantity(item._id, -1);
});

const itemQuantity = document.createElement("span");
itemQuantity.textContent = item.quantity;

const increaseButton = document.createElement("button");
increaseButton.textContent = "+";
increaseButton.type = "button";

increaseButton.addEventListener("click", () => {
  updateCartQuantity(item._id, 1);
});

quantityControls.appendChild(decreaseButton);
quantityControls.appendChild(itemQuantity);
quantityControls.appendChild(increaseButton);


    const itemPrice = document.createElement("p");
    itemPrice.textContent =
      `₦${(item.priceNGN * item.quantity).toLocaleString("en-NG")}`;

      // REMOVE MEAL BUTTON
const removeButton = document.createElement("button");
removeButton.textContent = "Remove";
removeButton.type = "button";
removeButton.className = "remove-cart-item";

removeButton.addEventListener("click", () => {
  shoppingCart = shoppingCart.filter(
    (cartItem) => cartItem._id !== item._id
  );

  displayCart();
});

   itemRow.appendChild(itemName);
itemRow.appendChild(quantityControls);
itemRow.appendChild(itemPrice);
itemRow.appendChild(removeButton);

    cartItems.appendChild(itemRow);
  });

  cartTotal.textContent = `₦${total.toLocaleString("en-NG")}`;
}


// UPDATE CART QUANTITY
function updateCartQuantity(mealId, change) {
  const meal = shoppingCart.find(
    (item) => item._id === mealId
  );

  if (!meal) return;

  meal.quantity += change;

  if (meal.quantity <= 0) {
    shoppingCart = shoppingCart.filter(
      (item) => item._id !== mealId
    );
  }

  displayCart();
}

function addToCart(meal) {
  const existingMeal = shoppingCart.find(
    (item) => item._id === meal._id
  );

  if (existingMeal) {
    existingMeal.quantity += 1;
  } else {
    shoppingCart.push({
      _id: meal._id,
      name: meal.name,
      priceNGN: meal.priceNGN,
      priceUSD: meal.priceUSD,
      image: meal.image,
      quantity: 1
    });
  }

  displayCart();

  alert(`${meal.name} added to your cart!`);
}

// OPEN FOODIES CHECKOUT
const checkoutButton = document.getElementById("checkoutButton");
const checkoutSection = document.getElementById("checkoutSection");

if (checkoutButton && checkoutSection) {
  checkoutButton.addEventListener("click", () => {
    if (shoppingCart.length === 0) {
      alert("Please add a meal to your cart before checkout.");
      return;
    }

    checkoutSection.hidden = false;

    checkoutSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
}

// RESTORE CHECKOUT AFTER CUSTOMER LOGIN
const urlParams = new URLSearchParams(window.location.search);

if (
    urlParams.get("checkout") === "1" &&
    shoppingCart.length > 0 &&
    checkoutSection
) {
    displayCart();

    checkoutSection.hidden = false;

    checkoutSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// HANDLE FOODIES CHECKOUT FORM
const checkoutForm = document.getElementById("checkoutForm");

if (checkoutForm) {
  checkoutForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (shoppingCart.length === 0) {
      alert("Your cart is empty. Please add a meal first.");
      return;
    }

    const submitButton = checkoutForm.querySelector(
      'button[type="submit"]'
    );

   const selectedBranch = document.getElementById("checkoutBranch").value;

if (!selectedBranch) {
  alert("Please select a Foodies branch before placing your order.");
  return;
}

const payload = {
  customerName: document.getElementById("customerName").value.trim(),
  customerPhone: document.getElementById("customerPhone").value.trim(),
  customerEmail: document.getElementById("customerEmail").value.trim(),
  deliveryAddress: document.getElementById("deliveryAddress").value.trim(),
  branchId: selectedBranch,

  items: shoppingCart.map((item) => ({
    mealId: item._id,
    quantity: item.quantity
  }))
};

    submitButton.disabled = true;
    submitButton.textContent = "Submitting Order...";

    try {
     const response = await fetch("/api/orders", {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    credentials: "same-origin",
    body: JSON.stringify(payload)
});

if (response.status === 401) {
    sessionStorage.setItem("foodiesReturnTo", "checkout");

    window.location.href = "/login.html";
    return;
}
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to place your order."
        );
      }

      alert(
        `Your order was placed successfully!\nOrder ID: ${result.orderId}\nTotal: ₦${Number(result.totalAmount).toLocaleString("en-NG")}`
      );

      shoppingCart = [];
      displayCart();
      checkoutForm.reset();
      checkoutSection.hidden = true;

    } catch (error) {
      console.error("Checkout error:", error);
      alert(error.message || "Unable to place your order. Please try again.");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Continue to Payment";
    }
  });
}