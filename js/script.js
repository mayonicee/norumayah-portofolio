(function () {
  "use strict";

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------ */
  /* Hero roll-film background: build cards, duplicate for seamless loop,
     auto-scroll slowly, allow manual drag to override momentarily.      */
  /* ------------------------------------------------------------------ */
  (function heroReel() {
    var track = document.getElementById("heroReel");
    if (!track) return;

    var labels = [
      "Sales Performance", "Customer Churn", "Campaign ROI",
      "Inventory Report", "HR Attrition", "Data Cleaning",
      "SQL Queries", "Dashboarding"
    ];

    function buildSet() {
      var frag = document.createDocumentFragment();
      labels.forEach(function (label) {
        var card = document.createElement("div");
        card.className = "reel-card";
        var span = document.createElement("span");
        span.className = "reel-card__label";
        span.textContent = label;
        card.appendChild(span);
        frag.appendChild(card);
      });
      return frag;
    }

    // duplicate the set twice so the track can loop seamlessly
    track.appendChild(buildSet());
    track.appendChild(buildSet());

    var offset = 0;
    var speed = 0.35; // px per frame
    var dragging = false;
    var startX = 0;
    var startOffset = 0;
    var halfWidth = 0;

    function measure() {
      halfWidth = track.scrollWidth / 2;
    }

    function applyTransform() {
      track.style.transform = "translateX(" + (-offset) + "px)";
    }

    function tick() {
      if (!dragging && !prefersReducedMotion) {
        offset += speed;
        if (halfWidth && offset >= halfWidth) offset -= halfWidth;
        applyTransform();
      }
      requestAnimationFrame(tick);
    }

    window.addEventListener("load", measure);
    window.addEventListener("resize", measure);
    measure();
    requestAnimationFrame(tick);

    function pointerDown(clientX) {
      dragging = true;
      startX = clientX;
      startOffset = offset;
      track.style.cursor = "grabbing";
    }
    function pointerMove(clientX) {
      if (!dragging) return;
      var dx = clientX - startX;
      offset = startOffset - dx;
      if (halfWidth) {
        offset = ((offset % halfWidth) + halfWidth) % halfWidth;
      }
      applyTransform();
    }
    function pointerUp() {
      dragging = false;
      track.style.cursor = "";
    }

    track.addEventListener("mousedown", function (e) { pointerDown(e.clientX); });
    window.addEventListener("mousemove", function (e) { pointerMove(e.clientX); });
    window.addEventListener("mouseup", pointerUp);

    track.addEventListener("touchstart", function (e) {
      pointerDown(e.touches[0].clientX);
    }, { passive: true });
    track.addEventListener("touchmove", function (e) {
      pointerMove(e.touches[0].clientX);
    }, { passive: true });
    track.addEventListener("touchend", pointerUp);
  })();

  /* ------------------------------------------------------------------ */
  /* Project 3D ring carousel: cards sit on a circle inside a             */
  /* preserve-3d wrapper. One rAF loop owns the ring's rotateX/rotateY    */
  /* (lerped toward a target every frame, so button jumps and the mouse-  */
  /* follow offset both animate smoothly through the same code path) and  */
  /* each card's scale/opacity (derived from how close its angle is to    */
  /* facing the camera).                                                  */
  /* ------------------------------------------------------------------ */
  (function projectRingCarousel() {
    var stage = document.getElementById("ringStage");
    var ring = document.getElementById("ring");
    var nav = document.getElementById("ringNav");
    if (!stage || !ring) return;

    var PROJECTS = [
      {
        title: "PredictaGuard",
        desc: "Sistem prediktif untuk deteksi risiko/anomali berbasis machine learning",
        fullDescription:
          "PredictaGuard adalah sistem berbasis machine learning yang dirancang untuk mendeteksi risiko dan anomali dari data secara prediktif. Project ini mencakup proses data preprocessing, feature engineering, dan pemodelan prediktif untuk menghasilkan insight yang actionable.",
        badge: "ML MODEL",
        colors: ["#A281FF", "#89D0FF"],
        liveUrl: null,
        githubUrl: "https://github.com/mayonicee/PredictaGuard"
      },
      {
        title: "DVD Rental Business Intelligence Platform",
        desc: "Platform business intelligence untuk analisis data penyewaan DVD",
        fullDescription:
          "Membangun platform business intelligence dari database DVD rental, mencakup analisis performa penyewaan, tren pelanggan, dan laporan pendapatan untuk mendukung pengambilan keputusan bisnis.",
        badge: "BI DASHBOARD",
        colors: ["#89D0FF", "#EBBF9A"],
        liveUrl: null,
        githubUrl: "https://github.com/mayonicee/DVD-Rental-Business-Intelligence-Platform"
      },
      {
        title: "DVD Rental Streamlit",
        desc: "Dashboard interaktif berbasis Streamlit untuk eksplorasi data DVD rental",
        fullDescription:
          "Versi interaktif dari analisis data DVD rental, dibangun menggunakan Streamlit, memungkinkan eksplorasi data secara real-time dengan filter dan visualisasi dinamis.",
        badge: "STREAMLIT APP",
        colors: ["#EB8280", "#A281FF"],
        liveUrl: null,
        githubUrl: "https://github.com/mayonicee/streamlit-dvd-rental"
      },
      {
        title: "Dental Clinic Queue System",
        desc: "Sistem antrian klinik gigi (dalam pengembangan)",
        fullDescription:
          "Sistem manajemen antrian untuk klinik gigi, sedang dalam tahap pengembangan.",
        badge: "SYSTEM DESIGN",
        colors: ["#EBBF9A", "#EB8280"],
        liveUrl: null,
        githubUrl: null,
        status: "coming-soon"
      },
      {
        title: "Library App Mobile",
        desc: "Aplikasi mobile untuk sistem manajemen perpustakaan",
        fullDescription:
          "Aplikasi mobile untuk manajemen perpustakaan, mencakup peminjaman, pengembalian, dan pelacakan koleksi buku.",
        badge: "MOBILE APP",
        colors: ["#A281FF", "#EB8280"],
        liveUrl: null,
        githubUrl: "https://github.com/mayonicee/Library-System-Final-Project_"
      }
    ];

    var ANGLE_STEP = 360 / PROJECTS.length;
    var MAX_ROTATION_X = 15; // deg of ring tilt at full cursor deflection, vertical (unchanged: direct position mapping)
    var TILT_STEP = 7.5; // per tilt-button click
    var MIN_SCALE = 0.7;
    var MIN_OPACITY = 0.4;
    // Horizontal cursor navigation is velocity-based, not position-based:
    // holding the cursor off-center continuously accumulates rotation for as
    // long as it's held there, instead of snapping to a bounded target. A
    // bounded position mapping (like tilt still uses) could never exceed
    // ANGLE_STEP if MAX_ROTATION_Y < ANGLE_STEP, so no amount of cursor
    // deflection could ever reach the next card -- accumulating without a
    // cap fixes that regardless of how small MAX_NAV_SPEED is tuned.
    var MAX_NAV_SPEED = 70; // deg/sec of rotation at full deflection (deltaX = +-1)
    var NAV_EASE_EXPONENT = 1.6; // >1 means small deflections near center barely move it (no hard dead zone, just gentle), edges ramp up fast

    // Each card lives in a "slot" that only ever carries the ring-placement
    // transform (rotateY(baseAngle) translateZ(radius) -- static, set once).
    // The card itself gets a per-frame counter-rotation that cancels its own
    // slot angle *and* the ring's current spin, so it always billboards
    // toward the camera. Without this, a card 72deg around the ring is
    // nearly edge-on to the viewer and shrinks to an unreadable sliver --
    // billboarding keeps every card a full, legible rectangle and leaves
    // scale/opacity as the only depth cue, matching the "surrounding cards
    // stay visible" requirement.
    var cards = PROJECTS.map(function (project, i) {
      var slot = document.createElement("div");
      slot.className = "ring-slot";

      var card = document.createElement("button");
      card.type = "button";
      card.className = "ring-card";
      card.style.setProperty("--card-tint-a", project.colors[0]);
      card.style.setProperty("--card-tint-b", project.colors[1]);

      var bg = document.createElement("span");
      bg.className = "ring-card__bg";
      var grid = document.createElement("span");
      grid.className = "ring-card__grid";
      var index = document.createElement("span");
      index.className = "ring-card__index";
      index.textContent = String(i + 1).padStart(2, "0");
      var badge = document.createElement("span");
      badge.className = "pill ring-card__badge";
      badge.textContent = project.badge;
      var overlay = document.createElement("span");
      overlay.className = "ring-card__overlay";
      var body = document.createElement("span");
      body.className = "ring-card__body";
      body.innerHTML =
        '<span class="ring-card__title">' + project.title + "</span>" +
        '<span class="ring-card__desc">' + project.desc + "</span>";

      card.appendChild(bg);
      card.appendChild(grid);
      card.appendChild(index);
      card.appendChild(badge);
      card.appendChild(overlay);
      card.appendChild(body);

      card.addEventListener("click", function () {
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        // Only the card currently facing the camera responds to clicks.
        if (i !== activeIndex) return;
        openModal(project);
      });

      slot.appendChild(card);
      ring.appendChild(slot);
      return { slot: slot, el: card, baseAngle: i * ANGLE_STEP };
    });

    var radius = 450;
    function layoutSlots() {
      cards.forEach(function (card) {
        card.slot.style.transform = "rotateY(" + card.baseAngle + "deg) translateZ(" + radius + "px)";
      });
    }
    function measureRadius() {
      // offsetWidth is transform-invariant (unlike getBoundingClientRect,
      // which would return the perspective-projected on-screen size once a
      // card already has translateZ applied -- reading that back in would
      // feed the projected size into the next radius, inflating forever).
      var sample = cards[0].el.offsetWidth;
      if (sample > 0) radius = Math.round(sample * 1.45);
      layoutSlots();
    }
    measureRadius();
    window.addEventListener("resize", measureRadius);
    window.addEventListener("load", measureRadius);

    function normalizeAngle(deg) {
      deg = deg % 360;
      if (deg > 180) deg -= 360;
      if (deg <= -180) deg += 360;
      return deg;
    }

    // ONE target per axis, from whichever source last touched it (continuous
    // cursor position, a nav-button step, or a touch drag) -- and ONE rAF
    // loop that lerps current* toward target* every frame, applies the
    // resulting transform, and derives which card is "active" from it. No
    // other code path is allowed to write to the ring's transform directly.
    var targetRotationY = 0;
    var targetRotationX = 0;
    var currentRotationY = 0;
    var currentRotationX = 0;
    var activeIndex = 0;
    var lastTime = null;
    var rafId = null;

    // Set (cheaply) by the mousemove handler; consumed here, once per frame,
    // where dt is available -- position-to-velocity conversion has to live
    // in the rAF loop, not the event handler, since it needs elapsed time.
    var isHoveringStage = false;
    var hoverDeltaX = 0;

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function tick(now) {
      if (lastTime === null) lastTime = now;
      var dt = now - lastTime;
      lastTime = now;

      if (isHoveringStage) {
        // Combined navigation signal (point 1): sign gives direction (right
        // = next, left = previous), magnitude gets eased so small deflections
        // near center barely register while full deflection ramps up to
        // MAX_NAV_SPEED -- but it's never exactly zero for a nonzero input,
        // so there's no hard dead zone.
        var navSignal = Math.sign(hoverDeltaX) * Math.pow(Math.abs(hoverDeltaX), NAV_EASE_EXPONENT);
        // minus, to match the sign convention the rotate-right button already
        // uses (it does -= ANGLE_STEP to advance), so cursor-right and the
        // right nav button always agree on which way is "next".
        targetRotationY -= navSignal * MAX_NAV_SPEED * (dt / 1000);
      }

      // frame-rate independent lerp: ~90% of the way to the target every
      // 220ms, which works out to a per-frame factor around 0.1-0.15 at a
      // steady 60Hz -- smooth but still feels responsive to the cursor.
      var smoothing = 1 - Math.pow(0.1, dt / 220);
      currentRotationY += (targetRotationY - currentRotationY) * smoothing;
      currentRotationX += (targetRotationX - currentRotationX) * smoothing;

      ring.style.transform = "rotateX(" + currentRotationX + "deg) rotateY(" + currentRotationY + "deg)";

      var n = PROJECTS.length;
      activeIndex = (((Math.round(-currentRotationY / ANGLE_STEP)) % n) + n) % n;

      cards.forEach(function (card, i) {
        var effective = normalizeAngle(card.baseAngle + currentRotationY);
        var facing = Math.cos((effective * Math.PI) / 180); // 1 = facing camera, -1 = facing away
        var t = (facing + 1) / 2; // 0..1
        var scale = MIN_SCALE + (1 - MIN_SCALE) * t;
        var opacity = MIN_OPACITY + (1 - MIN_OPACITY) * t;
        // cancel the slot's own angle plus the ring's current spin so the
        // card's face always billboards toward the camera (see comment above
        // the slot/card setup for why).
        var counterY = -(card.baseAngle + currentRotationY);
        card.el.style.transform = "rotateY(" + counterY + "deg) scale(" + scale.toFixed(3) + ")";
        card.el.style.opacity = opacity.toFixed(3);
        card.el.style.zIndex = String(Math.round(t * 1000));
        card.el.classList.toggle("is-active", i === activeIndex);
      });

      rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);

    // This is a plain static page with no component unmount lifecycle, so
    // there's no framework hook to tie into -- pagehide (navigating away or
    // closing the tab) is the closest equivalent, and stopping the loop
    // there is what "cancel on unmount" reduces to in this architecture.
    window.addEventListener("pagehide", function () {
      if (rafId !== null) cancelAnimationFrame(rafId);
    });

    /* ---------------------------------------------------------------- */
    /* Desktop: cursor position anywhere in the stage drives two           */
    /* independent effects that stay independent on purpose --             */
    /* horizontal (deltaX) is a velocity for browsing cards (see tick()    */
    /* above), vertical (deltaY) is still a direct bounded tilt angle,     */
    /* unchanged from before. The handler only ever writes plain numbers;  */
    /* the rAF loop does all the smoothing/DOM work. Rect is cached on     */
    /* enter/resize, never read inside the mousemove handler itself.       */
    /* ---------------------------------------------------------------- */
    var stageRect = null;
    stage.addEventListener("mouseenter", function () {
      stageRect = stage.getBoundingClientRect();
      isHoveringStage = true;
    });
    stage.addEventListener("mousemove", function (e) {
      if (!stageRect) stageRect = stage.getBoundingClientRect();
      var centerX = stageRect.left + stageRect.width / 2;
      var centerY = stageRect.top + stageRect.height / 2;
      hoverDeltaX = clamp((e.clientX - centerX) / (stageRect.width / 2), -1, 1);
      var deltaY = clamp((e.clientY - centerY) / (stageRect.height / 2), -1, 1);
      targetRotationX = deltaY * MAX_ROTATION_X;
    });
    stage.addEventListener("mouseleave", function () {
      // Tilt still eases back to level on leave (unchanged). Horizontal
      // navigation does NOT reset -- it's an accumulated "where you've
      // browsed to," not a spring-loaded offset, so leaving the stage just
      // stops the accumulation in place, same as releasing a nav button.
      isHoveringStage = false;
      hoverDeltaX = 0;
      targetRotationX = 0;
      stageRect = null;
    });
    window.addEventListener("resize", function () {
      stageRect = null;
    });

    /* ---------------------------------------------------------------- */
    /* Mobile/touch: no hover, so a horizontal drag steps targetRotationY */
    /* the same way a nav-button click would (vertical drag is left alone */
    /* so the page still scrolls normally instead of fighting the ring).  */
    /* ---------------------------------------------------------------- */
    var touchId = null;
    var touchStartX = 0;
    var touchStartY = 0;
    var touchTargetAtStart = 0;
    var touchHorizontal = null;
    var suppressClick = false;
    var STEP_PX = 60;

    stage.addEventListener(
      "pointerdown",
      function (e) {
        if (e.pointerType !== "touch") return;
        touchId = e.pointerId;
        touchStartX = e.clientX;
        touchStartY = e.clientY;
        touchTargetAtStart = targetRotationY;
        touchHorizontal = null;
      },
      { passive: true }
    );

    stage.addEventListener(
      "pointermove",
      function (e) {
        if (touchId === null || e.pointerId !== touchId) return;
        var dx = e.clientX - touchStartX;
        var dy = e.clientY - touchStartY;

        if (touchHorizontal === null) {
          if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
          touchHorizontal = Math.abs(dx) > Math.abs(dy);
          if (!touchHorizontal) {
            touchId = null; // vertical swipe: let the page scroll
            return;
          }
        }
        if (!touchHorizontal) return;

        e.preventDefault();
        var steps = Math.trunc(dx / STEP_PX);
        targetRotationY = touchTargetAtStart + steps * ANGLE_STEP;
      },
      { passive: false }
    );

    function endTouch(e) {
      if (touchId === null || (e.pointerId !== undefined && e.pointerId !== touchId)) return;
      if (touchHorizontal) {
        suppressClick = true;
        // Some browsers never fire a compat click after a touch moved this
        // far, so the card's click handler (which would otherwise clear the
        // flag) never runs -- without this timeout, suppressClick would
        // stay stuck true and silently eat every future click.
        setTimeout(function () {
          suppressClick = false;
        }, 300);
      }
      touchId = null;
      touchHorizontal = null;
    }
    stage.addEventListener("pointerup", endTouch);
    stage.addEventListener("pointercancel", endTouch);

    /* ---------------------------------------------------------------- */
    /* Nav buttons: kept as an accessible/no-hover alternative. They bump */
    /* target* by one step and let the same rAF lerp animate the change.  */
    /* Buttons live outside the stage, so clicking one never fires the    */
    /* stage's mousemove handler and clobber the target it just set.      */
    /* ---------------------------------------------------------------- */
    if (nav) {
      nav.addEventListener("click", function (e) {
        var btn = e.target.closest(".ring-nav__btn");
        if (!btn) return;
        switch (btn.dataset.action) {
          case "rotate-left":
            targetRotationY += ANGLE_STEP;
            break;
          case "rotate-right":
            targetRotationY -= ANGLE_STEP;
            break;
          case "tilt-up":
            targetRotationX = clamp(targetRotationX + TILT_STEP, -MAX_ROTATION_X, MAX_ROTATION_X);
            break;
          case "tilt-down":
            targetRotationX = clamp(targetRotationX - TILT_STEP, -MAX_ROTATION_X, MAX_ROTATION_X);
            break;
        }
      });
    }

    /* ---------------------------------------------------------------- */
    /* Detail modal: 2-column layout (tilting image frame + info). The    */
    /* frame's cursor-tilt is a plain CSS transition driven by inline      */
    /* transform, not a rAF loop -- simplest approach that still reads as  */
    /* smooth, per spec.                                                   */
    /* ---------------------------------------------------------------- */
    var modal = document.getElementById("projectModal");
    var modalBadge = document.getElementById("projectModalBadge");
    var modalTitle = document.getElementById("projectModalTitle");
    var modalTagline = document.getElementById("projectModalTagline");
    var modalDesc = document.getElementById("projectModalDesc");
    var modalFrame = document.getElementById("projectModalFrame");
    var modalFrameBg = document.getElementById("projectModalFrameBg");
    var modalLaunch = document.getElementById("projectModalLaunch");
    var modalGlobe = document.getElementById("projectModalGlobe");
    var modalGithub = document.getElementById("projectModalGithub");
    var lastFocused = null;

    // href="#" would otherwise scroll the page when the disabled "Coming
    // Soon" state is clicked -- aria-disabled is the source of truth here.
    if (modalLaunch) {
      modalLaunch.addEventListener("click", function (e) {
        if (modalLaunch.getAttribute("aria-disabled") === "true") e.preventDefault();
      });
    }

    function openModal(project) {
      if (!modal) return;
      lastFocused = document.activeElement;
      modalBadge.textContent = project.badge;
      modalTitle.textContent = project.title;
      modalTagline.textContent = project.desc;
      modalDesc.textContent = project.fullDescription || project.desc;
      if (modalFrameBg) {
        modalFrameBg.style.setProperty("--card-tint-a", project.colors[0]);
        modalFrameBg.style.setProperty("--card-tint-b", project.colors[1]);
      }

      // Main action button: live demo takes priority, GitHub repo is the
      // fallback (same gradient-border style, just different text/target),
      // and only when neither exists does it become a disabled "coming soon".
      if (modalLaunch) {
        modalLaunch.classList.remove("btn--disabled");
        if (project.liveUrl) {
          modalLaunch.textContent = "Launch";
          modalLaunch.href = project.liveUrl;
          modalLaunch.setAttribute("target", "_blank");
          modalLaunch.removeAttribute("aria-disabled");
          modalLaunch.title = "";
        } else if (project.githubUrl) {
          modalLaunch.textContent = "View Code";
          modalLaunch.href = project.githubUrl;
          modalLaunch.setAttribute("target", "_blank");
          modalLaunch.removeAttribute("aria-disabled");
          modalLaunch.title = "";
        } else {
          modalLaunch.textContent = "Coming Soon";
          modalLaunch.href = "#";
          modalLaunch.removeAttribute("target");
          modalLaunch.setAttribute("aria-disabled", "true");
          modalLaunch.classList.add("btn--disabled");
          modalLaunch.title = "Project ini sedang dalam pengembangan";
        }
      }

      // Globe/GitHub icon links are independent secondary shortcuts: each
      // only appears when its own URL exists, regardless of what the main
      // button above is showing. Inline style.display (not the `hidden`
      // attribute) because .project-modal__icon-link's own `display: flex`
      // would otherwise win the cascade over [hidden]'s UA-level display:none.
      if (modalGlobe) {
        modalGlobe.style.display = project.liveUrl ? "" : "none";
        if (project.liveUrl) modalGlobe.href = project.liveUrl;
      }
      if (modalGithub) {
        modalGithub.style.display = project.githubUrl ? "" : "none";
        if (project.githubUrl) modalGithub.href = project.githubUrl;
      }

      if (modalFrame) modalFrame.style.transform = ""; // reset any leftover tilt from a previous open

      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      var closeBtn = modal.querySelector(".project-modal__close");
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
    }

    if (modal) {
      Array.prototype.forEach.call(modal.querySelectorAll("[data-modal-close]"), function (el) {
        el.addEventListener("click", closeModal);
      });
      document.addEventListener("keydown", function (e) {
        if (!modal.classList.contains("is-open")) return;

        if (e.key === "Escape") {
          closeModal();
          return;
        }

        // Focus trap: cycle Tab/Shift+Tab between the close button, the
        // launch button, and the two icon links instead of leaving the modal.
        if (e.key === "Tab") {
          var focusables = Array.prototype.filter.call(
            modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
            function (el) { return el.offsetParent !== null; }
          );
          if (!focusables.length) return;
          var first = focusables[0];
          var last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      });
    }

    /* ---------------------------------------------------------------- */
    /* Cursor-tilt on the image frame only -- the info column (Launch     */
    /* button, icon links) is untouched since the listeners are scoped to  */
    /* #projectModalFrame specifically. Does nothing on touch devices      */
    /* since there's no persistent mousemove there.                        */
    /* ---------------------------------------------------------------- */
    if (modalFrame) {
      var MAX_FRAME_TILT = 10; // deg
      var frameRect = null;

      modalFrame.addEventListener("mouseenter", function () {
        frameRect = modalFrame.getBoundingClientRect();
      });
      modalFrame.addEventListener("mousemove", function (e) {
        if (!frameRect) frameRect = modalFrame.getBoundingClientRect();
        var centerX = frameRect.left + frameRect.width / 2;
        var centerY = frameRect.top + frameRect.height / 2;
        var percentX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (frameRect.width / 2)));
        var percentY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (frameRect.height / 2)));
        modalFrame.style.transform =
          "rotateY(" + (percentX * MAX_FRAME_TILT) + "deg) rotateX(" + (-percentY * MAX_FRAME_TILT) + "deg)";
      });
      modalFrame.addEventListener("mouseleave", function () {
        frameRect = null;
        modalFrame.style.transform = "rotateY(0deg) rotateX(0deg)";
      });
      window.addEventListener("resize", function () {
        frameRect = null;
      });
    }
  })();

  /* ------------------------------------------------------------------ */
  /* Organization Experience data model. hasCertificate/hasDocumentation   */
  /* live here, per activity, so toggling which activities actually have  */
  /* a certificate/photo on hand is a one-line data edit -- both the D1    */
  /* accordion and the D2 certificate grid render FROM this single array,  */
  /* so a toggle here automatically updates both.                         */
  /* ------------------------------------------------------------------ */
  var ORG_EXPERIENCE = [
    {
      title: "Member of Student Development and Competition",
      organization: "PUFA Computer Science",
      yearGroups: {
        "2025": [
          { activity: "Documentation Compshadow", hasDocumentation: true, hasCertificate: true, certificateFile: "Compshadow 2025.jpg", fileType: "image" },
          { activity: "FR X Sponsor CSGO", hasCertificate: true, certificateFile: "FR X Sponsorship CSGO 2025.png", fileType: "image" },
          { activity: "Decor Compiftar", hasCertificate: true, certificateFile: null, fileType: null },
          { activity: "Games Social Project", hasCertificate: true, certificateFile: null, fileType: null },
          { activity: "FR X F&B Comparative Study", hasCertificate: true, certificateFile: "FR X F&B CompStud 2025.png", fileType: "image" },
          { activity: "PIC Documentation Compscigala", hasDocumentation: true, hasCertificate: true, certificateFile: "PIC Docum Compscigala 2025.pdf", fileType: "pdf" },
          { activity: "PIC Sponsorship BizConnect", hasCertificate: true, certificateFile: null, fileType: null },
          { activity: "Hackathon Compsphere", hasCertificate: true, certificateFile: "Hackathon Compsphere 2025.png", fileType: "image" },
          { activity: "PM Compcrusader", hasCertificate: true, certificateFile: null, fileType: null }
        ]
      }
    },
    {
      title: "Vice of Student Development and Competition",
      organization: "PUFA Computer Science",
      yearGroups: {
        "2025": [
          { activity: "Logistic X F&B 1 & 2 Compbraints", hasCertificate: true, certificateFile: null, fileType: null }
        ],
        "2026": [
          { activity: "SPV Compcrusader Gemastik", hasCertificate: true, certificateFile: null, fileType: null },
          { activity: "F&B Compiftar", hasCertificate: true, certificateFile: null, fileType: null },
          { activity: "Scoring Compscigala", hasCertificate: true, certificateFile: null, fileType: null }
        ]
      }
    },
    {
      title: "Participant — Youth Today",
      organization: "AIESEC President University",
      certificateFile: "The Most Inspiring Youth Today AIESEC 2024.jpg",
      fileType: "image"
    },
    {
      title: "Participant — AIESEC Future Leaders Summer Peak 2025",
      organization: "President University",
      achievement: "Mind Hero of AFL, Best Group",
      // All four AFL-related files are evidence of this one achievement
      // (confirmed with the user rather than guessing at a single "best" one).
      achievementFiles: [
        { file: "AFL Summer Peak 2025.png", type: "image" },
        { file: "Best Group of AFL 2025.jpg", type: "image" },
        { file: "Mind Hero of AFL 2025.jpg", type: "image" },
        { file: "best group and mind hero of afl.jpg", type: "image" }
      ]
    },
    {
      title: "Public Relation — Social Project DigiAksi 2025",
      organization: "President University",
      certificateFile: "DigiAksi.JPG",
      fileType: "image"
    }
  ];

  // Real certificate/documentation files live in /assets/images; filenames
  // contain spaces/&/parens so every reference needs URI-encoding.
  function assetPath(filename) {
    return "assets/images/" + encodeURIComponent(filename);
  }

  var PDF_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/>' +
    '<path d="M15 2v5h5"/><path d="M8 13h3M8 16h6M8 10h2"/></svg>';

  // Small status-indicator icons for the accordion's per-activity list (a
  // certificate/documentation marker, not a link) and the achievement badge.
  var DOC_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/>' +
    '<path d="M14 3v5h5"/><path d="M8.5 12.5h7M8.5 16h5"/></svg>';

  var CAMERA_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M4 8a2 2 0 0 1 2-2h1.2l.9-1.4A2 2 0 0 1 9.8 3.6h4.4a2 2 0 0 1 1.7 1l.9 1.4H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/>' +
    '<circle cx="12" cy="13" r="3.2"/></svg>';

  // Lucide's "trophy" icon path (MIT-licensed), used verbatim since this
  // project has no icon library installed and shouldn't add a dependency
  // just for one icon.
  var TROPHY_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    'stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>' +
    '<path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/>' +
    '<path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>' +
    '<path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>' +
    '<path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';

  /* ------------------------------------------------------------------ */
  /* D1 accordion timeline + D2 certificate grid, both rendered from      */
  /* ORG_EXPERIENCE above. Runs before certificateLightbox below so the    */
  /* .cert-card buttons it creates already exist when that queries them.  */
  /* ------------------------------------------------------------------ */
  (function organizationExperience() {
    var timelineEl = document.getElementById("orgTimeline");
    var certGridEl = document.getElementById("certGrid");
    if (!timelineEl && !certGridEl) return;


    function buildTimeline() {
      if (!timelineEl) return;

      ORG_EXPERIENCE.forEach(function (entry, i) {
        // Never render a year heading with no activities under it -- filter
        // empty year buckets out here rather than trusting the data to never
        // contain one, so hasExpand also correctly reflects real content.
        var years = entry.yearGroups
          ? Object.keys(entry.yearGroups).filter(function (year) {
              return entry.yearGroups[year] && entry.yearGroups[year].length > 0;
            })
          : [];
        var hasExpand = years.length > 0;

        var item = document.createElement("div");
        item.className = "timeline-entry" + (hasExpand ? "" : " timeline-entry--static");

        var dot = document.createElement("span");
        dot.className = "timeline-entry__dot";
        dot.setAttribute("aria-hidden", "true");
        item.appendChild(dot);

        var headText = hasExpand ? document.createElement("span") : document.createElement("div");
        headText.className = "timeline-entry__headtext";
        headText.innerHTML =
          '<span class="timeline-entry__title">' + entry.title + "</span>" +
          '<span class="timeline-entry__org">' + entry.organization + "</span>";

        if (!hasExpand) {
          item.appendChild(headText);

          function buildFileLink(title, file, fileType, ariaLabel) {
            var link = document.createElement("button");
            link.type = "button";
            link.className = "achievement-file-link";
            link.dataset.title = title;
            link.dataset.file = file;
            link.dataset.fileType = fileType;
            link.setAttribute("aria-label", ariaLabel);
            link.title = "Lihat sertifikat";
            link.textContent = "📄";
            return link;
          }

          if (entry.achievement) {
            var achievement = document.createElement("div");
            achievement.className = "timeline-entry__achievement";
            var trophyIcon = document.createElement("span");
            trophyIcon.className = "timeline-entry__achievement-icon";
            trophyIcon.setAttribute("aria-hidden", "true");
            trophyIcon.innerHTML = TROPHY_ICON_SVG;
            var achievementText = document.createElement("span");
            achievementText.textContent = "Achievement: " + entry.achievement;
            achievement.appendChild(trophyIcon);
            achievement.appendChild(achievementText);
            item.appendChild(achievement);

            if (entry.achievementFiles && entry.achievementFiles.length) {
              var achievementRow = document.createElement("div");
              achievementRow.className = "achievement-files";
              entry.achievementFiles.forEach(function (f, idx) {
                achievementRow.appendChild(
                  buildFileLink(
                    entry.achievement + " — Bukti " + (idx + 1) + "/" + entry.achievementFiles.length,
                    f.file,
                    f.type,
                    "Lihat bukti pencapaian " + (idx + 1)
                  )
                );
              });
              item.appendChild(achievementRow);
            }
          } else if (entry.certificateFile) {
            var docRow = document.createElement("div");
            docRow.className = "achievement-files";
            docRow.appendChild(
              buildFileLink(entry.title, entry.certificateFile, entry.fileType, "Lihat dokumen " + entry.title)
            );
            item.appendChild(docRow);
          }

          timelineEl.appendChild(item);
          return;
        }

        var contentId = "orgEntryContent" + i;
        var expanded = i === 0; // first entry open by default, per spec

        var header = document.createElement("button");
        header.type = "button";
        header.className = "timeline-entry__header";
        header.setAttribute("aria-expanded", String(expanded));
        header.setAttribute("aria-controls", contentId);

        var chevron = document.createElement("span");
        chevron.className = "timeline-entry__chevron";
        chevron.setAttribute("aria-hidden", "true");
        chevron.textContent = "▾";

        header.appendChild(headText);
        header.appendChild(chevron);

        var wrap = document.createElement("div");
        wrap.className = "timeline-entry__content-wrap" + (expanded ? " is-open" : "");
        wrap.id = contentId;

        var content = document.createElement("div");
        content.className = "timeline-entry__content";

        years.forEach(function (year) {
          var yearGroup = document.createElement("div");
          yearGroup.className = "timeline-entry__year-group";

          var yearLabel = document.createElement("span");
          yearLabel.className = "timeline-entry__year";
          yearLabel.textContent = year;

          var list = document.createElement("ul");
          list.className = "timeline-entry__list";

          entry.yearGroups[year].forEach(function (act) {
            var li = document.createElement("li");

            var text = document.createElement("span");
            text.textContent = act.activity;
            li.appendChild(text);

            var icons = document.createElement("span");
            icons.className = "activity-icons";
            if (act.hasCertificate) {
              var certIcon = document.createElement("span");
              certIcon.className = "activity-icon";
              certIcon.setAttribute("role", "img");
              certIcon.setAttribute("aria-label", "Lihat sertifikat");
              certIcon.title = "Lihat sertifikat";
              certIcon.innerHTML = DOC_ICON_SVG;
              icons.appendChild(certIcon);
            }
            if (act.hasDocumentation) {
              var docIcon = document.createElement("span");
              docIcon.className = "activity-icon";
              docIcon.setAttribute("role", "img");
              docIcon.setAttribute("aria-label", "Lihat dokumentasi");
              docIcon.title = "Lihat dokumentasi";
              docIcon.innerHTML = CAMERA_ICON_SVG;
              icons.appendChild(docIcon);
            }
            li.appendChild(icons);
            list.appendChild(li);
          });

          yearGroup.appendChild(yearLabel);
          yearGroup.appendChild(list);
          content.appendChild(yearGroup);
        });

        wrap.appendChild(content);
        item.appendChild(header);
        item.appendChild(wrap);
        timelineEl.appendChild(item);

        header.addEventListener("click", function () {
          var isOpen = header.getAttribute("aria-expanded") === "true";
          header.setAttribute("aria-expanded", String(!isOpen));
          wrap.classList.toggle("is-open", !isOpen);
        });
      });
    }

    function buildCertCard(act) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "cert-card";
      card.dataset.title = act.activity;
      card.dataset.file = act.certificateFile || "";
      card.dataset.fileType = act.fileType || "";

      var bg = document.createElement("span");
      bg.className = "cert-card__bg";
      bg.setAttribute("aria-hidden", "true");
      card.appendChild(bg);

      if (act.fileType === "image") {
        var img = document.createElement("img");
        img.className = "cert-card__img cert-card__img--photo";
        img.src = assetPath(act.certificateFile);
        img.alt = "Sertifikat " + act.activity;
        card.appendChild(img);

        // Extra full-coverage wash on top of the real photo (in addition to
        // the bottom label-readability overlay below) so wildly different
        // certificate art styles read as one consistent grid.
        var wash = document.createElement("span");
        wash.className = "cert-card__wash";
        wash.setAttribute("aria-hidden", "true");
        card.appendChild(wash);
      } else if (act.fileType === "pdf") {
        card.classList.add("cert-card--pdf");
        var pdfIcon = document.createElement("span");
        pdfIcon.className = "cert-card__pdf-icon";
        pdfIcon.setAttribute("aria-hidden", "true");
        pdfIcon.innerHTML = PDF_ICON_SVG;
        var pdfTag = document.createElement("span");
        pdfTag.className = "cert-card__pdf-tag";
        pdfTag.textContent = "PDF";
        card.appendChild(pdfIcon);
        card.appendChild(pdfTag);
      } else {
        // no matching file on disk: tinted placeholder (varied per nth-child
        // position via CSS) with a generic document icon
        card.classList.add("cert-card--placeholder");
        var placeholderIcon = document.createElement("span");
        placeholderIcon.className = "cert-card__placeholder-icon";
        placeholderIcon.setAttribute("aria-hidden", "true");
        placeholderIcon.innerHTML = DOC_ICON_SVG;
        card.appendChild(placeholderIcon);
      }

      var overlay = document.createElement("span");
      overlay.className = "cert-card__overlay";
      overlay.setAttribute("aria-hidden", "true");

      var label = document.createElement("span");
      label.className = "cert-card__label";
      label.textContent = act.activity;

      card.appendChild(overlay);
      card.appendChild(label);
      return card;
    }

    function buildCertGrid() {
      if (!certGridEl) return;

      // Group certified activities by year (merging across entries that
      // share the same year, e.g. both org roles have 2025 activities)
      // instead of one long undifferentiated list.
      var byYear = {};
      ORG_EXPERIENCE.forEach(function (entry) {
        if (!entry.yearGroups) return;
        Object.keys(entry.yearGroups).forEach(function (year) {
          entry.yearGroups[year].forEach(function (act) {
            if (!act.hasCertificate) return;
            if (!byYear[year]) byYear[year] = [];
            byYear[year].push(act);
          });
        });
      });

      Object.keys(byYear)
        .sort()
        .forEach(function (year) {
          var group = document.createElement("div");
          group.className = "cert-year-group";

          var yearLabel = document.createElement("span");
          yearLabel.className = "cert-year-group__label";
          yearLabel.textContent = year;
          group.appendChild(yearLabel);

          var grid = document.createElement("div");
          grid.className = "cert-grid";
          byYear[year].forEach(function (act) {
            grid.appendChild(buildCertCard(act));
          });
          group.appendChild(grid);

          certGridEl.appendChild(group);
        });
    }

    buildTimeline();
    buildCertGrid();
  })();

  /* ------------------------------------------------------------------ */
  /* Organization Experience & Certifications: the award/certificate      */
  /* grid (Blok D2) and the achievement/document file links in Blok D1     */
  /* both open this one lightbox on click. Reuses the same .project-modal  */
  /* markup/CSS as the project detail modal above, just with different     */
  /* content -- kept as its own small controller rather than touching the  */
  /* already-working project modal code. Branches on fileType: a real      */
  /* image renders full-size, a PDF gets an icon + "open in new tab" /      */
  /* "download" links (embedding PDFs in an iframe is unreliable across    */
  /* browsers, especially on mobile, so this is the more robust choice),   */
  /* and a missing file (certificateFile: null) shows a plain message      */
  /* instead of a broken/empty image.                                      */
  /* ------------------------------------------------------------------ */
  (function certificateLightbox() {
    var modal = document.getElementById("certModal");
    var modalImage = document.getElementById("certModalImage");
    var modalTitle = document.getElementById("certModalTitle");
    var modalMessage = document.getElementById("certModalMessage");
    var modalActions = document.getElementById("certModalActions");
    var triggers = document.querySelectorAll(".cert-card, .achievement-file-link");
    if (!modal || !triggers.length) return;

    var lastFocused = null;

    function buildActionLink(label, file, isDownload) {
      var link = document.createElement("a");
      link.className = "btn btn--sm" + (isDownload ? " btn--ghost" : "");
      link.href = assetPath(file);
      link.textContent = label;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (isDownload) link.setAttribute("download", "");
      return link;
    }

    function openModal(trigger) {
      lastFocused = document.activeElement;

      var title = trigger.dataset.title || "";
      var file = trigger.dataset.file || "";
      var fileType = trigger.dataset.fileType || "";

      modalTitle.textContent = title;
      modalImage.innerHTML = "";
      modalActions.innerHTML = "";
      modalMessage.hidden = true;
      modalActions.hidden = true;
      modalImage.hidden = false;

      if (fileType === "image" && file) {
        var img = document.createElement("img");
        img.className = "cert-modal__img";
        img.src = assetPath(file);
        img.alt = title || "Sertifikat";
        modalImage.appendChild(img);
      } else if (fileType === "pdf" && file) {
        var pdfIcon = document.createElement("span");
        pdfIcon.className = "cert-modal__pdf-icon";
        pdfIcon.setAttribute("aria-hidden", "true");
        pdfIcon.innerHTML = PDF_ICON_SVG;
        modalImage.appendChild(pdfIcon);

        modalActions.appendChild(buildActionLink("Buka PDF", file, false));
        modalActions.appendChild(buildActionLink("Download", file, true));
        modalActions.hidden = false;
      } else {
        modalImage.hidden = true;
        modalMessage.textContent = "Sertifikat belum tersedia";
        modalMessage.hidden = false;
      }

      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      var closeBtn = modal.querySelector(".project-modal__close");
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
    }

    Array.prototype.forEach.call(triggers, function (trigger) {
      trigger.addEventListener("click", function () {
        openModal(trigger);
      });
    });

    Array.prototype.forEach.call(modal.querySelectorAll("[data-cert-modal-close]"), function (el) {
      el.addEventListener("click", closeModal);
    });

    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("is-open")) return;

      if (e.key === "Escape") {
        closeModal();
        return;
      }

      // Focus trap: this panel only ever holds one focusable element (the
      // close button), so trapping just means Tab/Shift+Tab never leaves it.
      if (e.key === "Tab") {
        var focusables = Array.prototype.filter.call(
          modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
          function (el) { return el.offsetParent !== null; }
        );
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  })();

})();
