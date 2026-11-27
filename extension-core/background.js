
importScripts("focus.js", "relevance.js");

console.log("AETHRA Extension Started!");

const API_BASE_URL = "http://127.0.0.1:5000";

// Prevent duplicate website counting
const lastTrackedPage = new Map();

// Extension installation
chrome.runtime.onInstalled.addListener(() => {
    console.log("AETHRA Extension Installed Successfully!");
});

// START AND STOP FOCUS SESSION
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.action === "START_FOCUS_SESSION") {

        (async () => {
            try {
                const { task, topic, duration } = message;

                if (
                    !task ||
                    !topic ||
                    !Number.isFinite(Number(duration)) ||
                    Number(duration) <= 0
                ) {
                    throw new Error("Please provide valid focus details.");
                }

                // Keywords are optional because semantic NLP uses the topic
                await startFocusSession(
                    task,
                    topic,
                    [],
                    Number(duration)
                );

                const result = await chrome.storage.local.get("focusSession");

                const session = {
                    ...result.focusSession,
                    relevantVisits: 0,
                    unrelatedVisits: 0,
                    scrollStatus: "Not available"
                };

                await chrome.storage.local.set({
                    focusSession: session
                });

                lastTrackedPage.clear();

                console.log("AETHRA Focus Session Started!");
                sendResponse({ success: true, session });

            } catch (error) {
                console.error("Focus Session Error:", error);
                sendResponse({
                    success: false,
                    error: error.message
                });
            }
        })();

        return true;
    }

    // STOP FOCUS SESSION
    if (message.action === "STOP_FOCUS_SESSION") {

        (async () => {
            try {
                await chrome.alarms.clear("focusSessionEnd");

                const result = await chrome.storage.local.get("focusSession");

                if (result.focusSession) {
                    const updatedSession = {
                        ...result.focusSession,
                        status: "stopped",
                        endTime: Date.now()
                    };

                    await chrome.storage.local.set({
                        focusSession: updatedSession
                    });

                    lastTrackedPage.clear();

                    console.log("AETHRA Focus Session Stopped!");

                    sendResponse({
                        success: true,
                        session: updatedSession
                    });
                } else {
                    sendResponse({
                        success: false,
                        error: "No active focus session found."
                    });
                }

            } catch (error) {
                sendResponse({
                    success: false,
                    error: error.message
                });
            }
        })();

        return true;
    }
});


// FOCUS TIMER COMPLETION
chrome.alarms.onAlarm.addListener(async (alarm) => {

    if (alarm.name !== "focusSessionEnd") return;

    const result = await chrome.storage.local.get("focusSession");

    if (
        result.focusSession &&
        result.focusSession.status === "active"
    ) {
        const updatedSession = {
            ...result.focusSession,
            status: "completed",
            endTime: Date.now()
        };

        await chrome.storage.local.set({
            focusSession: updatedSession
        });

        console.log("AETHRA Focus Session Completed!");
    }
});


// WEBSITE RELEVANCE CHECK USING SEMANTIC NLP
async function checkCurrentWebsite(tabId = null) {

    try {
        const tabs = await chrome.tabs.query({
            active: true,
            lastFocusedWindow: true
        });

        if (tabs.length === 0) return;

        const tab = tabs[0];

        if (tabId !== null && tab.id !== tabId) return;
        if (!tab.url || tab.id === undefined) return;

        // Ignore Chrome internal pages
        if (
            !tab.url.startsWith("http://") &&
            !tab.url.startsWith("https://")
        ) {
            return;
        }

        const pageKey = `${tab.id}:${tab.url}`;

        if (lastTrackedPage.get(tab.id) === pageKey) return;

        const result = await chrome.storage.local.get("focusSession");

        if (
            !result.focusSession ||
            result.focusSession.status !== "active"
        ) {
            return;
        }

        const session = result.focusSession;

        const response = await fetch(
            `${API_BASE_URL}/api/relevance/check`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    focus_topic: session.topic,
                    page_title: tab.title || "",
                    page_url: tab.url
                })
            }
        );

        if (!response.ok) {
            throw new Error("Relevance API error: " + response.status);
        }

        const apiResult = await response.json();
        const data = apiResult.data || apiResult;

        const isRelevant = data.is_relevant;

        if (typeof isRelevant !== "boolean") {
            throw new Error("Invalid relevance response.");
        }

        const updatedSession = {
            ...session,
            relevantVisits: session.relevantVisits || 0,
            unrelatedVisits: session.unrelatedVisits || 0
        };

        if (isRelevant) {
            updatedSession.relevantVisits++;
        } else {
            updatedSession.unrelatedVisits++;
        }

        await chrome.storage.local.set({
            focusSession: updatedSession
        });

        lastTrackedPage.set(tab.id, pageKey);

        console.log("Website:", tab.title);
        console.log("NLP Verdict:", data.verdict);
        console.log("Is Relevant:", isRelevant);
        console.log("Relevant Visits:", updatedSession.relevantVisits);
        console.log("Unrelated Visits:", updatedSession.unrelatedVisits);

    } catch (error) {
        console.error("AETHRA Semantic NLP Error:", error.message);
    }
}


// DETECT TAB SWITCHING
chrome.tabs.onActivated.addListener(() => {
    checkCurrentWebsite();
});


// DETECT PAGE LOADING
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {

    if (changeInfo.status === "complete" && tab.active) {
        checkCurrentWebsite(tabId);
    }
});


// SCROLL TELEMETRY - ML BACKEND INTEGRATION
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

    if (message.action === "SCROLL_TELEMETRY") {

        (async () => {
            try {
                const telemetry = message.telemetry;

                if (!telemetry) {
                    throw new Error("Scroll telemetry is missing.");
                }

                const response = await fetch(
                    `${API_BASE_URL}/api/telemetry/scroll`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            avg_speed: telemetry.avg_speed,
                            pauses: telemetry.pauses,
                            longest_pause: telemetry.longest_pause,
                            direction_changes: telemetry.dir_changes,
                            percent_scrolled: telemetry.percent,
                            time_on_page: telemetry.time_spent
                        })
                    }
                );

                if (!response.ok) {
                    throw new Error("ML Backend error: " + response.status);
                }

                const result = await response.json();
                const data = result.data || result;

                console.log("AETHRA ML State:", data.state);
                console.log(
                    "AETHRA Recommended Action:",
                    data.recommended_action
                );

                // Save only the classifier result locally
                const sessionResult = await chrome.storage.local.get("focusSession");

                if (
                    sessionResult.focusSession &&
                    sessionResult.focusSession.status === "active"
                ) {
                    await chrome.storage.local.set({
                        focusSession: {
                            ...sessionResult.focusSession,
                            scrollStatus: data.state
                        }
                    });
                }

                sendResponse({
                    success: true,
                    data: data
                });

            } catch (error) {
                console.error("AETHRA ML Backend Error:", error.message);

                sendResponse({
                    success: false,
                    error: error.message
                });
            }
        })();

        return true;
    }
});
