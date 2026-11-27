
// AETHRA - Focus Management Module

async function startFocusSession(task, topic, keywords, duration) {

    if (
        !task ||
        !topic ||
        !Number.isFinite(Number(duration)) ||
        Number(duration) <= 0
    ) {
        throw new Error("Please provide valid focus details.");
    }

    const session = {
        task: task,
        topic: topic,
        keywords: Array.isArray(keywords) ? keywords : [],
        duration: Number(duration),
        startTime: Date.now(),
        status: "active"
    };

    // Save session details in Chrome Storage
    await chrome.storage.local.set({
        focusSession: session
    });

    // Create focus timer
    await chrome.alarms.create("focusSessionEnd", {
        delayInMinutes: Number(duration)
    });

    console.log("AETHRA Focus Session Started!");
    console.log("Task:", task);
    console.log("Topic:", topic);
    console.log("Focus Duration:", duration, "minutes");

    return session;
}
