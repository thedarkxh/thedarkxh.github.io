/**
 * GhostWire Steganography Carrier Handler
 * Seamless client-side embedding and extraction of encrypted payloads in PNGs
 */

const GW_Stego = (() => {
  // Generate a random synthetic pixel carrier if user doesn't provide an image
  function generateSyntheticCarrier(width = 600, height = 400) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Create an abstract cyberpunk gradient texture
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0b0d13');
    grad.addColorStop(0.5, '#1b233a');
    grad.addColorStop(1, '#0e1726');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle noise pattern
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const noise = (Math.random() - 0.5) * 20;
      d[i] = Math.min(255, Math.max(0, d[i] + noise));
      d[i+1] = Math.min(255, Math.max(0, d[i+1] + noise));
      d[i+2] = Math.min(255, Math.max(0, d[i+2] + noise));
      d[i+3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  // Load an image file into an HTML Canvas
  function fileToCanvas(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve(canvas);
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Hide secret into an image
  async function hideSecret(secretText, imageFile = null) {
    let canvas;
    if (imageFile) {
      canvas = await fileToCanvas(imageFile);
    } else {
      canvas = generateSyntheticCarrier(800, 600);
    }

    return GW_Crypto.embedInCanvas(canvas, secretText);
  }

  // Extract secret from an image
  async function extractSecret(imageFile) {
    const canvas = await fileToCanvas(imageFile);
    return GW_Crypto.extractFromCanvas(canvas);
  }

  return {
    hideSecret,
    extractSecret
  };
})();
