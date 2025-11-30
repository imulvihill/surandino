import './style.css'
import { coffees } from './data.js'
import L from 'leaflet'

// Fix for Leaflet default icon issues in Vite/Webpack
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

document.addEventListener('DOMContentLoaded', () => {
  renderCoffeeGrid();
  setupModal();
  setupScrollAnimations();
});

function renderCoffeeGrid() {
  const grid = document.getElementById('coffee-grid');
  grid.innerHTML = coffees.map((coffee, index) => `
    <div class="coffee-card fade-in-up" data-id="${coffee.id}" style="transition-delay: ${index * 0.1}s">
      <div class="card-image" style="background-image: url('${coffee.image}')"></div>
      <div class="card-content">
        <div class="card-header">
          <h3 class="coffee-name">${coffee.name}</h3>
          <div class="score-container">
            <span class="coffee-score">${coffee.score}</span>
            <div class="mini-notes">
              ${coffee.notes.map(n => `<span class="mini-note-dot" style="background-color: ${n.color};" title="${n.name}"></span>`).join('')}
            </div>
          </div>
        </div>
        <p class="coffee-farmer">Por ${coffee.farmer}</p>
        <div class="tags">
          <span class="tag">${coffee.region}</span>
          <span class="tag">${coffee.process}</span>
        </div>
      </div>
    </div>
  `).join('');

  // Add click listeners
  document.querySelectorAll('.coffee-card').forEach(card => {
    card.addEventListener('click', () => {
      const id = parseInt(card.dataset.id);
      openModal(id);
    });
  });
}

let map = null;

function openModal(id) {
  const coffee = coffees.find(c => c.id === id);
  if (!coffee) return;

  const modalOverlay = document.getElementById('modal-overlay');
  const modalBody = document.getElementById('modal-body');

  modalBody.innerHTML = `
    <div class="modal-body-grid">
      <div class="modal-left">
        <h2 style="margin-bottom: 0.5rem; text-align: left; font-size: 2.5rem; line-height: 1.1;">${coffee.name}</h2>
        <p style="color: #666; margin-bottom: 2rem; font-size: 1.1rem;">${coffee.description}</p>
        
        <div class="detail-section">
          <div class="detail-title">Ficha Técnica Café</div>
          <div class="info-grid">
            <div class="info-item"><label>Variedad</label><span>${coffee.variety}</span></div>
            <div class="info-item"><label>Proceso</label><span>${coffee.process}</span></div>
            <div class="info-item"><label>Puntaje</label><span style="color: var(--color-primary); font-size: 1.4rem;">${coffee.score}</span></div>
            <div class="info-item"><label>Altitud</label><span>${coffee.altitude}</span></div>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-title">Perfil Sensorial</div>
          <div class="flavor-wheel-container" id="flavor-wheel-${coffee.id}">
            <!-- Flavor Wheel SVG will be injected here -->
          </div>
          <div class="tags" style="margin-top: 1rem; justify-content: center;">
            ${coffee.notes.map(n => `<span class="tag" style="background: ${n.color}20; border: 1px solid ${n.color}; color: #333;">${n.name}</span>`).join('')}
          </div>
        </div>
      </div>

      <div class="modal-right">
        <div class="detail-section">
          <div class="detail-title">Ficha Técnica Finca</div>
          <div class="info-grid">
            <div class="info-item"><label>Caficultor</label><span>${coffee.farmer}</span></div>
            <div class="info-item"><label>Región</label><span>${coffee.region}</span></div>
            <div class="info-item"><label>Tamaño</label><span>${coffee.farm_details.size}</span></div>
            <div class="info-item"><label>Plantas</label><span>${coffee.farm_details.plants}</span></div>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-title">Biodiversidad</div>
          <div class="bio-list">
            ${coffee.biodiversity.map(bio => `
              <div class="bio-item">
                <span>${bio.type === 'Fauna' ? '🐾' : '🌿'}</span>
                ${bio.name}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-title">Ubicación</div>
          <div id="map-${coffee.id}" class="map-container"></div>
        </div>
      </div>
    </div>
  `;

  modalOverlay.classList.remove('hidden');
  modalOverlay.classList.add('active');

  // Initialize Map
  setTimeout(() => {
    if (map) {
      map.remove();
      map = null;
    }
    const mapContainer = document.getElementById(`map-${coffee.id}`);
    if (mapContainer) {
      map = L.map(mapContainer).setView([coffee.location.lat, coffee.location.lng], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      L.marker([coffee.location.lat, coffee.location.lng]).addTo(map)
        .bindPopup(coffee.name)
        .openPopup();
    }
  }, 100); // Small delay to allow DOM to update

  // Draw Flavor Wheel with animation
  setTimeout(() => {
    drawFlavorWheel(coffee.notes, `flavor-wheel-${coffee.id}`);
  }, 300);
}

function setupModal() {
  const modalOverlay = document.getElementById('modal-overlay');
  const closeBtn = document.getElementById('close-modal');

  const closeModal = () => {
    modalOverlay.classList.remove('active');
    setTimeout(() => {
      modalOverlay.classList.add('hidden');
    }, 300);
  };

  closeBtn.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });
}

function drawFlavorWheel(notes, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const size = 300;
  const center = size / 2;
  const radius = size / 2 - 10;

  const totalNotes = notes.length;
  const sliceAngle = (2 * Math.PI) / totalNotes;

  let svgContent = `<svg width="100%" height="100%" viewBox="0 0 ${size} ${size}" style="overflow: visible;">`;

  // Add a filter for drop shadow
  svgContent += `
    <defs>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="3"/>
        <feOffset dx="2" dy="2" result="offsetblur"/>
        <feComponentTransfer>
          <feFuncA type="linear" slope="0.3"/>
        </feComponentTransfer>
        <feMerge> 
          <feMergeNode in="offsetblur"/>
          <feMergeNode in="SourceGraphic"/> 
        </feMerge>
      </filter>
    </defs>
  `;

  notes.forEach((note, index) => {
    const startAngle = index * sliceAngle;
    const endAngle = (index + 1) * sliceAngle;

    // Calculate path
    const x1 = center + radius * Math.cos(startAngle);
    const y1 = center + radius * Math.sin(startAngle);
    const x2 = center + radius * Math.cos(endAngle);
    const y2 = center + radius * Math.sin(endAngle);

    const pathData = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`;

    // Animation: Scale from center
    svgContent += `
      <path d="${pathData}" fill="${note.color}" stroke="white" stroke-width="2" filter="url(#shadow)">
        <animateTransform 
            attributeName="transform" 
            type="scale" 
            from="0" 
            to="1" 
            begin="${index * 0.1}s" 
            dur="0.5s" 
            fill="freeze" 
            additive="sum"
            centerX="${center}"
            centerY="${center}"
        />
      </path>
    `;

    // Add text label
    const labelAngle = startAngle + sliceAngle / 2;
    const labelRadius = radius * 0.65;
    const lx = center + labelRadius * Math.cos(labelAngle);
    const ly = center + labelRadius * Math.sin(labelAngle);

    // Rotate text to align with slice
    const rotation = labelAngle * (180 / Math.PI);
    const textRotation = rotation > 90 && rotation < 270 ? rotation + 180 : rotation;

    svgContent += `
      <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="14" font-weight="bold" 
            style="text-shadow: 0px 1px 3px rgba(0,0,0,0.5); pointer-events: none; opacity: 0;" transform="rotate(${textRotation}, ${lx}, ${ly})">
        ${note.name}
        <animate attributeName="opacity" from="0" to="1" begin="${index * 0.1 + 0.3}s" dur="0.3s" fill="freeze" />
      </text>`;
  });

  // Inner circle for aesthetic
  svgContent += `<circle cx="${center}" cy="${center}" r="${radius * 0.25}" fill="white" stroke="#eee" stroke-width="1" />`;
  svgContent += `</svg>`;

  container.innerHTML = svgContent;
}

function setupScrollAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.fade-in-up').forEach(section => {
    observer.observe(section);
  });
}
