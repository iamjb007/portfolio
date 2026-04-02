const roles = [
  "Research Scholar",
  "AI/ML Developer",
  "Computer Vision Researcher",
  "Edge AI Enthusiast"
];

const typingElement = document.getElementById("typing-text");
const yearElement = document.getElementById("year");
const navToggle = document.getElementById("nav-toggle");
const navLinks = document.getElementById("nav-links");

let roleIndex = 0;
let charIndex = 0;
let deleting = false;

function typeLoop() {
  if (!typingElement) {
    return;
  }

  const currentRole = roles[roleIndex];

  if (deleting) {
    charIndex -= 1;
  } else {
    charIndex += 1;
  }

  typingElement.textContent = currentRole.slice(0, charIndex);

  let timeout = deleting ? 45 : 85;

  if (!deleting && charIndex === currentRole.length) {
    deleting = true;
    timeout = 1500;
  } else if (deleting && charIndex === 0) {
    deleting = false;
    roleIndex = (roleIndex + 1) % roles.length;
    timeout = 400;
  }

  window.setTimeout(typeLoop, timeout);
}

function setupReveal() {
  const revealItems = document.querySelectorAll(".reveal");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.18 });

  revealItems.forEach((item) => observer.observe(item));
}

function setupNav() {
  if (!navToggle || !navLinks) {
    return;
  }

  navToggle.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

function setupBackground() {
  const canvas = document.getElementById("bg-canvas");
  if (!canvas) {
    return;
  }

  const context = canvas.getContext("2d");
  const particles = [];
  const particleCount = window.innerWidth < 768 ? 36 : 68;

  function resizeCanvas() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * ratio;
    canvas.height = window.innerHeight * ratio;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function createParticle() {
    return {
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      radius: Math.random() * 2.2 + 0.8,
      speedX: (Math.random() - 0.5) * 0.35,
      speedY: (Math.random() - 0.5) * 0.35,
      hue: Math.random() > 0.5 ? 210 : 275
    };
  }

  function resetParticles() {
    particles.length = 0;
    for (let i = 0; i < particleCount; i += 1) {
      particles.push(createParticle());
    }
  }

  function drawConnections() {
    for (let i = 0; i < particles.length; i += 1) {
      for (let j = i + 1; j < particles.length; j += 1) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 130) {
          context.strokeStyle = `rgba(120, 146, 255, ${0.12 - distance / 1400})`;
          context.lineWidth = 1;
          context.beginPath();
          context.moveTo(particles[i].x, particles[i].y);
          context.lineTo(particles[j].x, particles[j].y);
          context.stroke();
        }
      }
    }
  }

  function animate() {
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const gradient = context.createLinearGradient(0, 0, window.innerWidth, window.innerHeight);
    gradient.addColorStop(0, "rgba(77, 163, 255, 0.08)");
    gradient.addColorStop(0.5, "rgba(159, 92, 255, 0.05)");
    gradient.addColorStop(1, "rgba(57, 255, 212, 0.04)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, window.innerWidth, window.innerHeight);

    particles.forEach((particle) => {
      particle.x += particle.speedX;
      particle.y += particle.speedY;

      if (particle.x < 0 || particle.x > window.innerWidth) {
        particle.speedX *= -1;
      }
      if (particle.y < 0 || particle.y > window.innerHeight) {
        particle.speedY *= -1;
      }

      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fillStyle = particle.hue === 210 ? "rgba(77, 163, 255, 0.8)" : "rgba(159, 92, 255, 0.72)";
      context.shadowBlur = 12;
      context.shadowColor = particle.hue === 210 ? "rgba(77, 163, 255, 0.45)" : "rgba(159, 92, 255, 0.45)";
      context.fill();
      context.shadowBlur = 0;
    });

    drawConnections();
    window.requestAnimationFrame(animate);
  }

  resizeCanvas();
  resetParticles();
  animate();

  window.addEventListener("resize", () => {
    resizeCanvas();
    resetParticles();
  });
}

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

typeLoop();
setupReveal();
setupNav();
setupBackground();
