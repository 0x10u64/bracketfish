const reloadPage = async () => {
  const response = await fetch(window.location.href, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Reload failed: ${response.status}`);
  }

  const doc = new DOMParser().parseFromString(
    await response.text(),
    "text/html",
  );

  const postsDiv = doc.getElementById("posts");
  if (!postsDiv || postsDiv.tagName !== "DIV") {
    throw new Error("No posts element in response");
  }

  const oldPostsDiv = document.getElementById("posts");
  if (!oldPostsDiv || oldPostsDiv.tagName !== "DIV") {
    throw new Error("No posts element in current page");
  }

  oldPostsDiv.replaceChildren(...postsDiv.childNodes);
};

/**
 * @template {Exclude<keyof HTMLElementTagNameMap, "select">} K
 * @param {HTMLElement | null} el
 * @param {K} tag
 * @returns {el is HTMLElementTagNameMap[K]}
 */
const isTag = (el, tag) => Boolean(el && el.tagName.toLowerCase() === tag);

/**
 * @template {Exclude<keyof HTMLElementTagNameMap, "select">} K
 * @param {string} id
 * @param {K} tag
 * @returns {HTMLElementTagNameMap[K]}
 */
const queryElement = (id, tag) => {
  const el = document.getElementById(id);
  if (!isTag(el, tag)) {
    throw new Error(`Expected ${tag} for #${id}`);
  }
  return el;
};

/**
 * @param {EventTarget | null} target
 * @returns {target is Element}
 */
const isElement = (target) => target !== null && "tagName" in target;

document.addEventListener("DOMContentLoaded", () => {
  const threadId = window.location.pathname.split("/")[2] || null;

  const postForm = queryElement("postForm", "form");
  const postFormContent = queryElement("postFormContent", "textarea");
  const postFormSubmit = queryElement("postFormSubmit", "input");
  const emojiPicker = queryElement("emojiPicker", "div");
  const reloadAnchor = queryElement("reloadAnchor", "a");
  const autoReloadInput = document.getElementById("autoReloadInput");
  const autoReloadSpan = document.getElementById("autoReloadSpan");

  document.addEventListener("click", (event) => {
    if (!isElement(event.target)) {
      return;
    }

    const anchor = event.target.closest('.post a[href^="#p"]');
    if (anchor && anchor.tagName === "A") {
      const href = anchor.getAttribute("href");
      if (href && /^#p[0-9a-f]{8}$/.test(href)) {
        document.querySelectorAll(".highlight").forEach((el) => {
          el.classList.remove("highlight");
        });

        const targetPost = document.getElementById(href.slice(1));
        if (targetPost && targetPost.tagName === "DIV") {
          targetPost.classList.add("highlight");
          setTimeout(() => targetPost.classList.remove("highlight"), 5000);
        }
      }
    }

    const imageButton = event.target.closest(".post-image-button");
    if (imageButton && imageButton.tagName === "BUTTON") {
      const image = imageButton.querySelector("img");
      if (image && image.tagName === "IMG") {
        const pressed = imageButton.getAttribute("data-pressed") !== "true";
        imageButton.setAttribute("data-pressed", String(pressed));
        image.classList.toggle("expanded", pressed);
      }
    }

    const replyAnchor = event.target.closest('.post > div > a[href="#"]');
    if (replyAnchor && replyAnchor.tagName === "A") {
      event.preventDefault();

      const post = replyAnchor.closest(".post");
      if (!post || post.tagName !== "DIV") {
        return;
      }

      postFormContent.focus();
      postFormContent.value += `>>${post.id.slice(1)}\n`;
    }
  });

  emojiPicker.querySelectorAll("button[data-emoji]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button && button.tagName === "BUTTON") {
        const emoji = button.getAttribute("data-emoji");
        if (emoji) {
          postFormContent.value += `[${emoji}]`;
        }
      }
    });
  });

  const handleSubmit = async () => {
    postFormSubmit.disabled = true;

    try {
      const formData = new FormData(postForm);
      if (threadId) {
        formData.set("thread", threadId);
      }

      const response = await fetch("/api/posts", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to create post");
      }

      await reloadPage();
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Unknown post error",
      );
      console.error(error);
    } finally {
      postForm.reset();
      postFormSubmit.disabled = false;
    }
  };

  postForm.reset();
  postForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void handleSubmit();
  });

  reloadAnchor.addEventListener("click", (event) => {
    event.preventDefault();
    void reloadPage();
  });

  if (isTag(autoReloadInput, "input") && isTag(autoReloadSpan, "span")) {
    /** @type {ReturnType<typeof setInterval> | undefined} */
    let autoReloadTimer;
    let autoReloadTicks = 0;

    const autoReloadTick = async () => {
      const elapsed = autoReloadTicks / 10;
      autoReloadTicks++;

      if (elapsed < 10) {
        autoReloadSpan.textContent = `Reloading in ${Math.ceil(10 - elapsed)}...`;
      } else if (elapsed === 10) {
        autoReloadSpan.textContent = "Reloading...";
        await reloadPage();
      } else if (elapsed >= 11) {
        clearInterval(autoReloadTimer);
        startAutoReload();
      }
    };

    const startAutoReload = () => {
      clearInterval(autoReloadTimer);

      autoReloadTicks = 0;
      if (!autoReloadInput.checked) {
        autoReloadSpan.textContent = "Auto reloading disabled";
        return;
      }

      void autoReloadTick();
      autoReloadTimer = setInterval(() => {
        void autoReloadTick();
      }, 100);
    };

    autoReloadInput.addEventListener("change", startAutoReload);
    startAutoReload();
  }
});
