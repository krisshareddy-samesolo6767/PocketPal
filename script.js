
// Get the Get Started button
const getStartedBtn = document.getElementById("getStartedBtn");

// Open the dashboard when the button is clicked
if (getStartedBtn) {
    getStartedBtn.addEventListener("click", function() {
        window.location.href = "dashboard.html";
    });
}
