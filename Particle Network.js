const particleConfig = {
	density: 0.00008,
	maxParticles: 120,
	maxMobileParticles: 45,
	minParticles: 18,
	mobileBreakpoint: 700,
	speed: 0.28,
	linkDistance: 135,
	mouseRadius: 160,
	particleColor: '--accent',
	linkColor: '--accent'
};

const canvas = document.querySelector('#particle-canvas');
const context = canvas.getContext('2d');

if (!context) {
	console.error('Unable to initialize the particle network canvas.');
} else {
	let width = 0;
	let height = 0;
	let pixelRatio = 1;
	let particles = [];
	let animationFrame = 0;
	let previousTime = 0;
	let mouse = null;
	let particleColor = '';
	let linkColor = '';
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

	// Read theme variables so the network follows the site's light and dark palettes.
	const updateColors = () => {
		const styles = getComputedStyle(document.documentElement);
		particleColor = styles.getPropertyValue(particleConfig.particleColor).trim();
		linkColor = styles.getPropertyValue(particleConfig.linkColor).trim();
	};

	// Start each particle with a slow velocity in a random direction.
	const createParticle = () => {
		const angle = Math.random() * Math.PI * 2;
		const speed = Math.random() * particleConfig.speed;
		return {
			x: Math.random() * width,
			y: Math.random() * height,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed
		};
	};

	// Match the canvas backing resolution to the viewport and scale its particle count.
	const resizeCanvas = () => {
		width = Math.max(window.innerWidth, 1);
		height = Math.max(window.innerHeight, 1);
		pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
		canvas.width = Math.round(width * pixelRatio);
		canvas.height = Math.round(height * pixelRatio);
		context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

		const mobile = width <= particleConfig.mobileBreakpoint;
		const maxParticles = mobile ? particleConfig.maxMobileParticles : particleConfig.maxParticles;
		const count = Math.min(maxParticles, Math.max(particleConfig.minParticles, Math.floor(width * height * particleConfig.density)));
		particles = particles.slice(0, count);
		while (particles.length < count) particles.push(createParticle());
		particles.forEach((particle) => {
			particle.x %= width;
			particle.y %= height;
		});

		if (reducedMotion.matches) drawFrame(0);
	};

	// Draw moving particles, their nearby links, and the cursor connections.
	const drawFrame = (delta) => {
		context.clearRect(0, 0, width, height);
		const step = Math.min(delta, 40) / 16.67;
		const linkDistanceSquared = particleConfig.linkDistance * particleConfig.linkDistance;

		for (let index = 0; index < particles.length; index += 1) {
			const particle = particles[index];
			if (!reducedMotion.matches && delta) {
				if (mouse) {
					const dx = particle.x - mouse.x;
					const dy = particle.y - mouse.y;
					const distance = Math.hypot(dx, dy);
					if (distance > 0 && distance < particleConfig.mouseRadius) {
						const force = (1 - distance / particleConfig.mouseRadius) * 0.012 * step;
						particle.vx += dx / distance * force;
						particle.vy += dy / distance * force;
					}
				}

				const damping = Math.pow(0.995, step);
				particle.vx *= damping;
				particle.vy *= damping;
				const velocity = Math.hypot(particle.vx, particle.vy);
				if (velocity > particleConfig.speed) {
					particle.vx = particle.vx / velocity * particleConfig.speed;
					particle.vy = particle.vy / velocity * particleConfig.speed;
				}
				particle.x += particle.vx * step;
				particle.y += particle.vy * step;
				if (particle.x < 0) particle.x += width;
				if (particle.x > width) particle.x -= width;
				if (particle.y < 0) particle.y += height;
				if (particle.y > height) particle.y -= height;
			}

			for (let otherIndex = index + 1; otherIndex < particles.length; otherIndex += 1) {
				const other = particles[otherIndex];
				const dx = particle.x - other.x;
				const dy = particle.y - other.y;
				const distanceSquared = dx * dx + dy * dy;
				if (distanceSquared < linkDistanceSquared) {
					const opacity = (1 - Math.sqrt(distanceSquared) / particleConfig.linkDistance) * 0.18;
					context.beginPath();
					context.strokeStyle = linkColor;
					context.globalAlpha = opacity;
					context.lineWidth = 1;
					context.moveTo(particle.x, particle.y);
					context.lineTo(other.x, other.y);
					context.stroke();
				}
			}

			if (mouse) {
				const distance = Math.hypot(particle.x - mouse.x, particle.y - mouse.y);
				if (distance < particleConfig.mouseRadius) {
					context.beginPath();
					context.strokeStyle = linkColor;
					context.globalAlpha = (1 - distance / particleConfig.mouseRadius) * 0.2;
					context.lineWidth = 1;
					context.moveTo(particle.x, particle.y);
					context.lineTo(mouse.x, mouse.y);
					context.stroke();
				}
			}

			context.beginPath();
			context.fillStyle = particleColor;
			context.globalAlpha = 0.45;
			context.arc(particle.x, particle.y, 1.6, 0, Math.PI * 2);
			context.fill();
		}

		context.globalAlpha = 1;
		if (mouse) {
			context.beginPath();
			context.fillStyle = particleColor;
			context.globalAlpha = 0.55;
			context.arc(mouse.x, mouse.y, 2, 0, Math.PI * 2);
			context.fill();
			context.globalAlpha = 1;
		}
	};

	// Keep only one animation loop active and stop it for hidden or reduced-motion pages.
	const animate = (time) => {
		animationFrame = 0;
		if (document.hidden || reducedMotion.matches) return;
		const delta = previousTime ? time - previousTime : 16.67;
		previousTime = time;
		drawFrame(delta);
		animationFrame = window.requestAnimationFrame(animate);
	};

	const startAnimation = () => {
		if (!document.hidden && !reducedMotion.matches && !animationFrame) {
			previousTime = 0;
			animationFrame = window.requestAnimationFrame(animate);
		} else if (reducedMotion.matches) {
			drawFrame(0);
		}
	};

	const stopAnimation = () => {
		if (animationFrame) window.cancelAnimationFrame(animationFrame);
		animationFrame = 0;
		previousTime = 0;
	};

	updateColors();
	resizeCanvas();
	window.addEventListener('resize', resizeCanvas, { passive: true });
	// Mouse pointers interact with the network; touch pointers are intentionally ignored.
	window.addEventListener('pointermove', (event) => {
		if (event.pointerType === 'mouse') mouse = { x: event.clientX, y: event.clientY };
	}, { passive: true });
	window.addEventListener('pointerleave', () => { mouse = null; });
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) stopAnimation();
		else startAnimation();
	});
	reducedMotion.addEventListener('change', () => {
		if (reducedMotion.matches) {
			stopAnimation();
			drawFrame(0);
		} else {
			startAnimation();
		}
	});
	new MutationObserver(updateColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	startAnimation();
}
