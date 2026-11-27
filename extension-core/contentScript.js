
// AETHRA - Scroll Telemetry Tracker

console.log("AETHRA Scroll Tracker Started!");

// Configuration
const WINDOW_DURATION = 20000;
const WINDOW_SECONDS = WINDOW_DURATION / 1000;
const PAUSE_THRESHOLD = 1500;

const pageStartTime = Date.now();

// Scroll tracking variables
let lastScrollTime = Date.now();
let lastScrollPosition = window.scrollY;
let lastDirection = 0;

let totalScrollDistance = 0;
let pauseCount = 0;
let longestPause = 0;
let directionChanges = 0;

let maxScrollReached = window.scrollY;
let pauseActive = false;


// Detect pauses
function updatePause(currentTime) {

    const pauseDuration = currentTime - lastScrollTime;

    if (pauseDuration > PAUSE_THRESHOLD && !pauseActive) {

        pauseCount++;
        pauseActive = true;

        longestPause = Math.max(
            longestPause,
            Math.min(pauseDuration / 1000, WINDOW_SECONDS)
        );
    }

    if (pauseActive) {
        longestPause = Math.max(
            longestPause,
            Math.min(pauseDuration / 1000, WINDOW_SECONDS)
        );
    }
}


// Track scrolling behaviour
window.addEventListener("scroll", () => {

    const currentTime = Date.now();
    const currentPosition = window.scrollY;

    updatePause(currentTime);

    const difference = currentPosition - lastScrollPosition;

    totalScrollDistance += Math.abs(difference);

    if (difference !== 0) {

        const currentDirection = Math.sign(difference);

        if (
            lastDirection !== 0 &&
            currentDirection !== lastDirection
        ) {
            directionChanges++;
        }

        lastDirection = currentDirection;
    }

    lastScrollTime = currentTime;
    lastScrollPosition = currentPosition;

    pauseActive = false;

    maxScrollReached = Math.max(
        maxScrollReached,
        currentPosition
    );

}, { passive: true });


// Check pauses regularly
setInterval(() => {
    updatePause(Date.now());
}, 250);


// Reset telemetry metrics
function resetTelemetryMetrics() {

    totalScrollDistance = 0;
    pauseCount = 0;
    longestPause = 0;
    directionChanges = 0;
}


// Send telemetry to background
function sendScrollTelemetry() {

    const currentTime = Date.now();

    updatePause(currentTime);

    const timeSpent = (currentTime - pageStartTime) / 1000;

    const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
    );

    const telemetry = {

        avg_speed: totalScrollDistance / WINDOW_SECONDS,

        pauses: pauseCount,

        longest_pause: longestPause,

        dir_changes: directionChanges,

        percent: Math.min(
            100,
            (maxScrollReached / maxScroll) * 100
        ),

        time_spent: timeSpent
    };

    console.log("AETHRA Scroll Telemetry:", telemetry);

    if (
        typeof chrome === "undefined" ||
        !chrome.runtime ||
        typeof chrome.runtime.sendMessage !== "function"
    ) {
        console.warn("AETHRA: Extension messaging unavailable.");
        resetTelemetryMetrics();
        return;
    }

    try {

        chrome.runtime.sendMessage({

            action: "SCROLL_TELEMETRY",
            telemetry: telemetry,
            pageTitle: document.title,
            pageURL: window.location.href

        }, (response) => {

            if (chrome.runtime.lastError) {

                console.error(
                    "AETHRA Telemetry Error:",
                    chrome.runtime.lastError.message
                );

                return;
            }

            console.log("AETHRA Telemetry Response:", response);

        });

    } catch (error) {

        console.error("AETHRA Messaging Error:", error.message);
    }

    resetTelemetryMetrics();
}


// Start telemetry every 20 seconds
setInterval(sendScrollTelemetry, WINDOW_DURATION);

console.log("AETHRA Scroll Telemetry System Ready!");
