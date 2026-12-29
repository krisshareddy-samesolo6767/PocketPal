// Firebase project settings
const firebaseConfig = {
    apiKey: "AIzaSyC0hB3j8ztTYESddEfOs4qnjWXP-h_zS_Y",
    authDomain: "pocketpal-f8202.firebaseapp.com",
    projectId: "pocketpal-f8202",
    storageBucket: "pocketpal-f8202.firebasestorage.app",
    messagingSenderId: "796351806123",
    appId: "1:796351806123:web:81ddeb482b3ae28a8f15ee"
};

// Connect to Firebase and Firestore
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// On localhost:5000 only, use the emulator (practice copy with fake data).
// The live site and other ports keep using the real Firebase.
if ((location.hostname === "localhost" || location.hostname === "127.0.0.1") &&
    location.port === "5000") {
    db.useEmulator("127.0.0.1", 8080);
    firebase.auth().useEmulator("http://127.0.0.1:9099");
}