document.addEventListener("DOMContentLoaded", async () => {
  var Steam_userID = "";
  const popupContent = document.getElementById("popup-content");
  const notOnSite = document.getElementById("not-on-site");
  const clear_button = document.getElementById("clear");
  const save_button = document.getElementById("save");
  const sync_button = document.getElementById("serverSync");

  // Load saved values
  chrome.storage.local.get(["userid", "username", "avatarUrl"], (data) => {
    if (data.userid) document.getElementById("userid").value = data.userid;
    if (data.username) document.getElementById("steam-username").textContent = data.username;
    if (data.avatarUrl) document.getElementById("steam-avatar").src = data.avatarUrl;
    Steam_userID = data.userid;
  });

  // Save values
  save_button.addEventListener("click", () => {
    const userid = document.getElementById("userid").value.trim();

    if (userid != "") {
      Steam_userID = userid;
      chrome.storage.local.set({ userid }, () => {
        document.getElementById("status").textContent = "Saved successfully!";
      });
      runFetchUserData();
    }
  });

  // Clear chrome.storage  userid values
  clear_button.addEventListener("click", () => {
    chrome.storage.local.remove(["userid"]);
    chrome.storage.local.remove(["username"]);
    chrome.storage.local.remove(["avatarUrl"]);
    document.getElementById("userid").value = "";
    document.getElementById("steam-username").textContent = "";
    document.getElementById("steam-avatar").src = "";
    document.getElementById("steam-avatar").alt = "Steam Avatar";
    Steam_userID = "";
  });


  // Check if Instant gaming is current opened tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab.url.startsWith("https://www.instant-gaming.com/")) {
    // Hide main content, show message
    popupContent.style.display = "none";
    notOnSite.style.display = "block";
    return;
  }
  else {
    // Otherwise, show main content
    popupContent.style.display = "block";
    notOnSite.style.display = "none"
  }
 
  async function getOwnedGames() {
    const res = await fetch(
      `https://q66s7cvdnb.execute-api.ap-southeast-2.amazonaws.com/default/InstantGamingExtensionFetchLibrary?userid=${encodeURIComponent(Steam_userID)}`
    );
    return await res.json();
  }

  async function getUserInfo() {
    const res = await fetch(
      `https://8vm111nind.execute-api.ap-southeast-2.amazonaws.com/default/InstantGamingExtensionFetchUserData?userid=${encodeURIComponent(Steam_userID)}`
    );
    return await res.json();
  }

  async function runFetchUserData() {
    try {
      const userInfo = await getUserInfo();

      if (!userInfo || userInfo.error) {
        console.error("Failed to fetch user info:", userInfo);
        return;
      }

      const avatar = document.getElementById("steam-avatar");
      const username = document.getElementById("steam-username");

      avatar.src = userInfo.profile_picture;
      avatar.alt = userInfo.username;

      username.textContent = userInfo.username;
      username.href = userInfo.profile_url;

      chrome.storage.local.set({
        avatarUrl: userInfo.profile_picture,
        username: userInfo.username,
        profileUrl: userInfo.profile_url
      });
    } catch (err) {
      console.error("Error fetching user info:", err);
    }
  }

  async function runLibrarySync(tab) {
    const ownedGames = (await getOwnedGames()).map(g => g.toLowerCase());

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (ownedGames) => {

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

        const images = document.querySelectorAll("img");
        const output = [];

        images.forEach(img => {

          const src = img.src || img.dataset.src;
          const alt = img.alt || "";

          if (!src || !src.includes("gaming-cdn.com/images/products")) return;

          const altLower = normalizeTitle(alt);
          const normalizedOwnedGames = ownedGames.map(game => normalizeTitle(game));

          const isOwned = normalizedOwnedGames.some(game =>
            altLower == game
          );


          if (isOwned) {
            // prevent duplicate processing
            if (!img.dataset.ownedProcessed) {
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

                badge.style.position = "absolute";
                badge.style.top = "6px";
                badge.style.right = "6px";
                badge.style.background = "#2ecc71";
                badge.style.color = "white";
                badge.style.padding = "4px 8px";
                badge.style.fontSize = "12px";
                badge.style.borderRadius = "6px";
                badge.style.fontWeight = "bold";
                badge.style.zIndex = "9999";

                parent.appendChild(badge);
              }
            }
          }
          output.push({ src, alt, isOwned });
        });
        return output;
      },
      args: [ownedGames]
    });
  }

  sync_button.addEventListener("click", () => {
    runLibrarySync(tab);
  });
});