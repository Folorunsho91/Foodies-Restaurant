# Foodies Landing Page

Foodies is an AI-powered food subscription that will make you eat healthy again, 365 days per year. It's tailored to your personal tastes and nutritional needs. A modern, responsive landing page for a food delivery and dietry service, built using HTML, CSS AND JS. This project demonstrates clean design, semantic markup, and mobile responsiveness. The signup form is connected to a Node.js/Express API that stores submissions in MongoDB.

## Features

- **Responsive Design:** Adapts seamlessly to mobile, tablet, and desktop screens.
- **Semantic HTML:** Uses proper HTML5 elements for accessibility and SEO.
- **Custom CSS Styling:** Stylish layout with custom fonts, colors, and transitions.
- **Hero Section:** Eye-catching introduction with call-to-action.
- **Menu Showcase:** Highlights featured dishes with images and descriptions.
- **Testimonials:** Displays customer feedback for credibility.
- **Signup Form:** Saves signup details to MongoDB through the Express API.
- **Footer:** Social media links and copyright.

## Folder Structure

```
Foodies-landing-page-HTML-CSS-only/
│
├── index.html              # Main landing page
├── css/                    # Custom CSS styles
|     |-- general.css
|     |-- queries.css
|     |-- style.css
|---js/                     # Simple small JavaScript Functions
|     |--script.js
|---Content.md              # Text Content for the project that can be copyed
├── Assets/                 # Food and UI images and Icons
|---LICENCE.md              #MIT License
|---manifest.webmanifest    #Manifest file for Android Icon display
|
└── README.md            # Project documentation
```

## Getting Started

1. **Clone the repository:**
    ```bash
    git clone <https://github.com/NEXSUS2002/Foodies-landing-page-HTML-CSS-only.git>
    ```
2. **Install dependencies:**
    ```bash
    npm install
    ```
3. **Configure MongoDB:** Copy `.env.example` to `.env` and set `MONGODB_URI` to your MongoDB connection string. A local MongoDB instance can use the example URI as-is.
4. **Start the website and API:**
    ```bash
    npm start
    ```
5. **Open** `http://localhost:3000`.

The API accepts `POST /api/signups` with JSON fields `fullName`, `email`, and `referralSource`. It returns `201` when the signup is stored, `409` if the email already exists, or `400` for invalid input. `GET /api/health` reports server/database readiness.

## Customization

- Replace images in the `Assets/` folder to match your brand or use the one there already.
- Edit text and menu items in `index.html`.
- Adjust colors and fonts in `general.css` :root pesudo-class variable selection.

## Credits

- Images: [Unsplash](https://unsplash.com/) / [Pexels](https://pexels.com/)
- Icons: [Font Awesome](https://fontawesome.com/) (if used)

## License

This project is open source and available under the [MIT License](/Foodies-landing-page-HTML-CSS-only/LICENCE.md).

---

**Created by NEXSUS**