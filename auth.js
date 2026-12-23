const authForm = document.getElementById("authForm");
const message = document.getElementById("message");
const buttons = authForm.querySelectorAll("button");

const errors = {
    "auth/email-already-in-use": "That email already has an account. Log in instead.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-login-credentials": "Wrong email or password.",
    "auth/too-many-requests": "Too many attempts. Wait a while and try again.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "auth/operation-not-allowed": "Email sign-in is not enabled in the Firebase console."
};

// Go to the dashboard once someone is logged in
firebase.auth().onAuthStateChanged(function(user) {
    if (user) window.location.replace("dashboard.html");
});

authForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const registering = event.submitter && event.submitter.value === "register";

    message.textContent = "";
    buttons.forEach(function(button) { button.disabled = true; });

    try {
        if (registering) {
            await firebase.auth().createUserWithEmailAndPassword(email, password);
        } else {
            await firebase.auth().signInWithEmailAndPassword(email, password);
        }
    } catch (error) {
        message.textContent = errors[error.code] || "Something went wrong. Please try again.";
        buttons.forEach(function(button) { button.disabled = false; });
    }
});
