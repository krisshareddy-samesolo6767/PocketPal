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