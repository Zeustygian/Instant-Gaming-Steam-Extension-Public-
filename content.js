let Steam_userID = "";

function getStorage(keys) {
    return new Promise(resolve => chrome.storage.local.get(keys, resolve));
}

function romanToNumber(str) {
    const romanMap = {I:1, V:5, X:10, L:50, C:100, D:500, M:1000};

    return str.replace(/\b([IVXLCDM]+)\b/gi, (match) => {
        let total = 0;
        let prev = 0;
        const letters = match.toUpperCase().split('').reverse();
        for (const letter of letters) {
            const value = romanMap[letter];
            if (!value) return match; // safety: not a valid Roman numeral
            if (value < prev) total -= value;
            else total += value;
            prev = value;
        }
        return total.toString();
    });
}

// Normalize game titles
function normalizeTitle(str) {
    cleaned_str = str
        .toLowerCase()
        .replace(/[\u2122]/g, "")  // remove ™ trademark symbols
        .replace(/[\u00AE]/g, "")  // remove ® trademark symbols
        .replace(/[\u00A9]/g, "")  // remove © trademark symbols
        .replace("- europe", "")
        .replace("- eu", "")
        .replace("- global", "")
        .replace("- goty edition", "")
        .replace("- game of the year edition", "")
        .replace("- game of the year", "")
        .replace("- deluxe edition", "")
        .replace("- platinum edition", "")
        .replace("- remastered edition", "")
        .replace("- complete edition", "")
        .replace(":", "")
        .trim()
        .replace(/\b([IVXLCDM]+)\b/gi, romanToNumber); // convert Roman numerals
    return cleaned_str;
}

// Get owned games from API
async function getOwnedGames() {
    if (!Steam_userID) return [];
    const res = await fetch(
        `https://q66s7cvdnb.execute-api.ap-southeast-2.amazonaws.com/default/InstantGamingExtensionFetchLibrary?userid=${encodeURIComponent(Steam_userID)}`
    );
    return await res.json();
}

// Mark owned games on the page
async function runLibrarySync() {
    const ownedGames = (await getOwnedGames()).map(normalizeTitle);

    const images = document.querySelectorAll("img");
    images.forEach(img => {
        const src = img.src || img.dataset.src;
        const alt = img.alt || "";

        if (!src || !src.includes("gaming-cdn.com/images/products")) return;

        const altLower = normalizeTitle(alt);
        const isOwned = ownedGames.some(game => altLower === game);

        if (isOwned && !img.dataset.ownedProcessed) {
            img.dataset.ownedProcessed = "true";

            // grayscale effect
            img.style.filter = "grayscale(100%) brightness(70%)";
            img.style.opacity = "0.6";

            const parent = img.parentElement;
            parent.style.position = "relative";

            if (!parent.querySelector(".owned-badge")) {
                const badge = document.createElement("div");
                badge.className = "owned-badge";
                badge.textContent = "Owned";
                badge.style.cssText = `
                    position: absolute;
                    top: 6px;
                    right: 6px;
                    background: #2ecc71;
                    color: white;
                    padding: 4px 8px;
                    font-size: 12px;
                    border-radius: 6px;
                    font-weight: bold;
                    z-index: 9999;
                `;
                parent.appendChild(badge);
            }
        }
    });
}

(async function init() {
    const data = await getStorage(["userid"]);
    if (data.userid) {
        Steam_userID = data.userid;
        runLibrarySync();
        const observer = new MutationObserver(() => runLibrarySync());
        observer.observe(document.body, { childList: true, subtree: true });
    }
})();