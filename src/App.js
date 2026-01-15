import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./fixLeafletIcons";

export default function App() {
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const [startLocation, setStartLocation] = useState("");
  const [endLocation, setEndLocation] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Store markers and layers to clear them when needed
  const markersRef = useRef([]);
  const layersRef = useRef([]);

  useEffect(() => {
    // If map is already initialized, don't create another one
    if (mapRef.current) {
      return;
    }

    // Ensure the DOM element exists before initializing the map
    if (!mapContainerRef.current) {
      console.error("Map container element not found");
      return;
    }

    const map = L.map(mapContainerRef.current).setView([12.9716, 77.5946], 13);
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);

    // Cleanup function to remove map when component unmounts
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Geocode address to coordinates using Nominatim
  const geocodeAddress = async (address) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`
      );
      const data = await response.json();
      
      if (data.length > 0) {
        return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      } else {
        throw new Error("Location not found");
      }
    } catch (error) {
      throw new Error("Failed to geocode address");
    }
  };

  // Clear all markers and layers from the map
  const clearMap = () => {
    markersRef.current.forEach(marker => {
      if (mapRef.current) {
        mapRef.current.removeLayer(marker);
      }
    });
    layersRef.current.forEach(layer => {
      if (mapRef.current) {
        mapRef.current.removeLayer(layer);
      }
    });
    markersRef.current = [];
    layersRef.current = [];
  };

  const animateRider = (path, marker, map) => {
    let i = 0;
    let routeLine = L.polyline(path, { color: "black", weight: 5 }).addTo(map);
    layersRef.current.push(routeLine);

    const interval = setInterval(() => {
      if (i >= path.length) {
        clearInterval(interval);
        return;
      }

      marker.setLatLng(path[i]);
      map.panTo(path[i]);

      map.removeLayer(routeLine);
      layersRef.current = layersRef.current.filter(layer => layer !== routeLine);

      const remainingPath = path.slice(i);
      routeLine = L.polyline(remainingPath, { color: "black", weight: 5 }).addTo(map);
      layersRef.current.push(routeLine);
      i++;
    }, 80);
  };

  const handleGenerateRoute = async () => {
    if (!startLocation.trim() || !endLocation.trim()) {
      setError("Please enter both start and end locations");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      // Clear previous route and markers
      clearMap();

      // Geocode both addresses
      const [startCoords, endCoords] = await Promise.all([
        geocodeAddress(startLocation),
        geocodeAddress(endLocation)
      ]);

      // Add markers for start and end locations
      const startMarker = L.marker(startCoords).addTo(mapRef.current).bindPopup("Start: " + startLocation);
      const endMarker = L.marker(endCoords).addTo(mapRef.current).bindPopup("End: " + endLocation);
      markersRef.current.push(startMarker, endMarker);

      // Create rider icon and marker
      const riderIcon = L.icon({
        iconUrl: "https://cdn-icons-png.flaticon.com/512/2972/2972185.png",
        iconSize: [40, 40],
      });

      const riderMarker = L.marker(startCoords, { icon: riderIcon }).addTo(mapRef.current);
      markersRef.current.push(riderMarker);

      // Fit map to show both locations
      const group = new L.featureGroup([startMarker, endMarker]);
      mapRef.current.fitBounds(group.getBounds().pad(0.1));

      // Fetch route
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${startCoords[1]},${startCoords[0]};${endCoords[1]},${endCoords[0]}?overview=full&geometries=geojson`
      );
      const data = await response.json();

      if (data.routes && data.routes[0]) {
        const coords = data.routes[0].geometry.coordinates.map((c) => [c[1], c[0]]);
        animateRider(coords, riderMarker, mapRef.current);
      } else {
        throw new Error("No route found between these locations");
      }

    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ position: "relative", height: "100vh", width: "100vw" }}>
      {/* Input Panel */}
      <div style={{
        position: "absolute",
        top: "10px",
        left: "10px",
        right: "10px",
        zIndex: 1000,
        background: "white",
        padding: "15px",
        borderRadius: "8px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
        maxWidth: "100%",
        boxSizing: "border-box"
      }}>
        <h3 style={{ 
          margin: "0 0 12px 0", 
          fontSize: "16px",
          fontWeight: "600"
        }}>🚚 Delivery Route Planner</h3>
        
        <div style={{ marginBottom: "8px" }}>
          <label style={{ 
            display: "block", 
            marginBottom: "4px",
            fontSize: "14px",
            fontWeight: "500"
          }}>📍 Start Location:</label>
          <input
            type="text"
            value={startLocation}
            onChange={(e) => setStartLocation(e.target.value)}
            placeholder="e.g., Bangalore Railway Station"
            style={{
              width: "100%",
              padding: "12px",
              border: "2px solid #e1e5e9",
              borderRadius: "6px",
              fontSize: "16px",
              boxSizing: "border-box",
              outline: "none",
              transition: "border-color 0.2s"
            }}
            onFocus={(e) => e.target.style.borderColor = "#007bff"}
            onBlur={(e) => e.target.style.borderColor = "#e1e5e9"}
          />
        </div>
        
        <div style={{ marginBottom: "12px" }}>
          <label style={{ 
            display: "block", 
            marginBottom: "4px",
            fontSize: "14px",
            fontWeight: "500"
          }}>🎯 End Location:</label>
          <input
            type="text"
            value={endLocation}
            onChange={(e) => setEndLocation(e.target.value)}
            placeholder="e.g., Cubbon Park, Bangalore"
            style={{
              width: "100%",
              padding: "12px",
              border: "2px solid #e1e5e9",
              borderRadius: "6px",
              fontSize: "16px",
              boxSizing: "border-box",
              outline: "none",
              transition: "border-color 0.2s"
            }}
            onFocus={(e) => e.target.style.borderColor = "#007bff"}
            onBlur={(e) => e.target.style.borderColor = "#e1e5e9"}
          />
        </div>
        
        <button
          onClick={handleGenerateRoute}
          disabled={isLoading}
          style={{
            width: "100%",
            padding: "14px",
            backgroundColor: isLoading ? "#6c757d" : "#007bff",
            color: "white",
            border: "none",
            borderRadius: "6px",
            cursor: isLoading ? "not-allowed" : "pointer",
            fontSize: "16px",
            fontWeight: "600",
            transition: "background-color 0.2s",
            touchAction: "manipulation"
          }}
          onMouseDown={(e) => {
            if (!isLoading) e.target.style.backgroundColor = "#0056b3";
          }}
          onMouseUp={(e) => {
            if (!isLoading) e.target.style.backgroundColor = "#007bff";
          }}
        >
          {isLoading ? "🔄 Generating Route..." : "🚀 Generate Route"}
        </button>
        
        {error && (
          <div style={{
            marginTop: "8px",
            padding: "10px",
            backgroundColor: "#f8d7da",
            color: "#721c24",
            border: "1px solid #f5c6cb",
            borderRadius: "6px",
            fontSize: "14px",
            lineHeight: "1.4"
          }}>
            ⚠️ {error}
          </div>
        )}
      </div>

      {/* Map Container */}
      <div 
        ref={mapContainerRef} 
        style={{ 
          height: "100vh", 
          width: "100%",
          touchAction: "pan-x pan-y"
        }} 
      />
    </div>
  );
}
