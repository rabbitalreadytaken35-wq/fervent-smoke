window.onload = () => {
  const map = L.map("map").setView([22.5744, 88.3629], 12);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors",
  }).addTo(map);

  let TC = [];
  let allMarkers = [];
  let searchMarker = null;

  const redIcon = new L.Icon({
    iconUrl:
      "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });

  const yellowIcon = new L.Icon({
    iconUrl:
      "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-yellow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });

  const blueIcon = new L.Icon.Default();

  fetch("TC.json")
    .then((res) => res.json())
    .then((data) => {
      TC = data;

      // Populate filter dropdown
      const modelSelect = document.getElementById("modelSelect");
      const uniqueModels = [...new Set(data.map((p) => p["Model"]))];
      uniqueModels.sort().forEach((model) => {
        const opt = document.createElement("option");
        opt.value = model;
        opt.textContent = model;
        modelSelect.appendChild(opt);
      });

      modelSelect.addEventListener("change", () => {
        const selectedModel = modelSelect.value;
        renderAllMarkers([], selectedModel); // no red highlight
      });

      renderAllMarkers(); // initially show all
    });

  function renderAllMarkers(highlighted = [], filterModel = "all") {
    allMarkers.forEach((m) => map.removeLayer(m));
    allMarkers = [];

    TC.forEach((point) => {
      const lat = parseFloat(point["Latitude"]);
      const lng = parseFloat(point["Longitude"]);
      const name = point["Training Partner Name"];
      const model = point["Model"];
      if (isNaN(lat) || isNaN(lng)) return;

      if (filterModel !== "all" && model !== filterModel) return;

      const isHighlighted = highlighted.includes(name);
      const marker = L.marker([lat, lng], {
        icon: isHighlighted ? redIcon : blueIcon,
      })
        .addTo(map)
        .bindPopup(
          `<strong>${name}</strong><br>Course: ${point["Course"]}<br>Area: ${point["Police Station"]}`
        );
      allMarkers.push(marker);
    });
  }

  window.searchAddress = async function () {
    const address = document.getElementById("address").value;
    if (!address) {
      alert("Please enter an address");
      return;
    }

    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      address
    )}`;

    const res = await fetch(url);
    const data = await res.json();

    if (data.length === 0) {
      alert("Address not found.");
      return;
    }

    const { lat, lon, display_name } = data[0];
    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);

    if (searchMarker) {
      map.removeLayer(searchMarker);
    }

    searchMarker = L.marker([latNum, lonNum], { icon: yellowIcon })
      .addTo(map)
      .bindPopup(`Searched: ${display_name}`)
      .openPopup();

    map.setView([latNum, lonNum], 12);

    // Calculate distance to each centre
    const withDistances = TC.map((point) => {
      const plat = parseFloat(point["Latitude"]);
      const plon = parseFloat(point["Longitude"]);
      const d = haversineDistance([latNum, lonNum], [plat, plon]);
      return { name: point["Training Partner Name"], distance: d };
    });
    // ADD THE DEBUG LINES RIGHT HERE:
    console.log("All distances calculated:");
    withDistances.forEach((item) => {
      console.log(item.name + ": " + item.distance.toFixed(2) + " km");
    });

    // Sort and get 10 nearest
    const nearest = withDistances
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 10)
      .map((p) => p.name);

    // ADD THE SECOND DEBUG LINE HERE:
    console.log("Nearest centers selected:", nearest);

    // Re-render markers with 3 nearest in red
    renderAllMarkers(nearest);
    const resultHTML = `
  <h3>Nearest Centres</h3>
  <table border="1" cellpadding="6" style="border-collapse: collapse; width: 100%;">
    <thead>
      <tr>
        <th>Centre Name</th>
        <th>Model</th>
        <th>Course</th>
        <th>Area</th>
        <th>Distance (km)</th>
      </tr>
    </thead>
    <tbody>
      ${withDistances
        .filter((p) => nearest.includes(p.name))
        .map((p) => {
          const details = TC.find(
            (fp) => fp["Training Partner Name"] === p.name
          );
          return `
            <tr>
              <td>${p.name}</td>            
              <td>${details["Model"] || ""}</td>
              <td>${details["Course"] || ""}</td>
              <td>${details["Police Station"] || ""}</td>
              <td>${p.distance.toFixed(2)}</td>
            </tr>
          `;
        })
        .join("")}
    </tbody>
  </table>
`;

    document.getElementById("results").innerHTML = resultHTML;
  };

  document.getElementById("address").addEventListener("keyup", function (e) {
    if (e.key === "Enter") {
      searchAddress();
    }
  });

  function haversineDistance([lat1, lon1], [lat2, lon2]) {
    const R = 6371; // km
    const toRad = (x) => (x * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
};
