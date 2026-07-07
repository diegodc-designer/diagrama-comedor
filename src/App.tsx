import React, { useState, useRef } from 'react';
import { Grid, Circle, Network, RefreshCw, Settings2, Move } from 'lucide-react';

const globalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&display=swap');
  
  .app-container {
    font-family: 'Montserrat', sans-serif;
  }
  
  .matrix-cell {
    transition: all 0.2s ease;
    cursor: pointer;
  }
  
  .matrix-cell:hover {
    background-color: #7CABC9 !important;
    opacity: 0.8;
  }

  .pulse-hub {
    animation: pulse 2s infinite;
  }

  @keyframes pulse {
    0% { stroke-width: 2; stroke-opacity: 1; }
    50% { stroke-width: 12; stroke-opacity: 0.3; }
    100% { stroke-width: 2; stroke-opacity: 1; }
  }
`;

// Paleta de Colores
const COLORS = {
  primary: '#2C4E65', 
  secondary: '#7CABC9', 
  background: '#F4F7F9',
  zones: {
    1: '#5D93B4', // Zona Académica
    2: '#8EBBD3', // Obras Ext y Paisaje
    3: '#3F7A9F', // Biblioteca y Admin
    4: '#2C4E65', // Comedor y Cocina (Núcleo)
    5: '#1A3242', // Zona Residencial
  },
  links: {
    1: '#2C4E65', // Directa
    2: '#7CABC9', // Indirecta
    3: '#E59866', // Servicio
  }
};

const ZONES_INFO = {
  1: 'Zona Académica y Cultural',
  2: 'Obras Ext. y de Paisaje',
  3: 'Biblioteca y Admin.',
  4: 'Comedor y Cocina (Núcleo)',
  5: 'Zona Residencial'
};

const INITIAL_NODES = [
  // FLUJO LINEAL (Línea de progresión principal)
  { id: 'entrada', label: 'Zona de Entrada', zone: 1, x: 100, y: 180, radius: 35 },
  { id: 'canchas', label: 'Canchas Deportivas', zone: 2, x: 260, y: 180, radius: 40 },
  { id: 'auditorio', label: 'Auditorio', zone: 1, x: 420, y: 180, radius: 35 },
  { id: 'biblio_admin', label: 'Biblioteca / Admin.', zone: 3, x: 580, y: 180, radius: 40 },
  { id: 'salones', label: 'Edificio de Salones', zone: 1, x: 740, y: 180, radius: 45 },
  { id: 'residencial', label: 'Zona Residencial', zone: 5, x: 900, y: 180, radius: 40 },

  // ZONA DE CULTIVO (Ubicada espacialmente 'detrás' de los salones)
  { id: 'cultivo', label: 'Zona de Cultivo', zone: 2, x: 740, y: 60, radius: 35 },

  // NÚCLEO (Ubicado al centro para conectar con todas las zonas)
  { id: 'comedor', label: 'Comedor Abierto', zone: 4, x: 500, y: 380, radius: 60, isHub: true },
  { id: 'cocina', label: 'Cocina / Talleres', zone: 4, x: 630, y: 380, radius: 30 },

  // ZONAS VERDES / RECREATIVAS (Alineadas 'enfrente' de todo el complejo)
  { id: 'verdes_1', label: 'Plaza Central', zone: 2, x: 250, y: 550, radius: 40 },
  { id: 'verdes_2', label: 'Actividad Recreativa', zone: 2, x: 500, y: 550, radius: 45 },
  { id: 'verdes_3', label: 'Humedales / Paisaje', zone: 2, x: 750, y: 550, radius: 40 },
];

const INITIAL_LINKS = [
  // FLUJO LINEAL PRINCIPAL
  { source: 'entrada', target: 'canchas', type: 1 },
  { source: 'canchas', target: 'auditorio', type: 1 },
  { source: 'auditorio', target: 'biblio_admin', type: 1 },
  { source: 'biblio_admin', target: 'salones', type: 1 },
  { source: 'salones', target: 'residencial', type: 1 },

  // CULTIVO (Conecta detrás de salones)
  { source: 'salones', target: 'cultivo', type: 1 },

  // CONEXIONES DEL COMEDOR (NÚCLEO A TODAS LAS ZONAS)
  { source: 'comedor', target: 'entrada', type: 1 },
  { source: 'comedor', target: 'canchas', type: 1 },
  { source: 'comedor', target: 'auditorio', type: 1 },
  { source: 'comedor', target: 'biblio_admin', type: 1 },
  { source: 'comedor', target: 'salones', type: 1 },
  { source: 'comedor', target: 'residencial', type: 1 },
  { source: 'comedor', target: 'cultivo', type: 2 },
  { source: 'comedor', target: 'verdes_2', type: 1 },
  
  // SERVICIO DE COCINA
  { source: 'comedor', target: 'cocina', type: 3 },

  // ZONAS VERDES (ENFRENTE, CONECTADAS AL ACCESO Y RESIDENCIAL)
  { source: 'verdes_1', target: 'verdes_2', type: 2 },
  { source: 'verdes_2', target: 'verdes_3', type: 2 },
  { source: 'entrada', target: 'verdes_1', type: 1 },
  { source: 'residencial', target: 'verdes_3', type: 2 }
];

export default function App() {
  const [nodes, setNodes] = useState(INITIAL_NODES);
  const [links, setLinks] = useState(INITIAL_LINKS);
  const [view, setView] = useState('bubble'); 
  
  const svgRef = useRef(null);
  const [draggingNodeId, setDraggingNodeId] = useState(null);

  // Soporte para mouse y pantallas táctiles
  const getCoordinates = (e) => {
    if (e.touches && e.touches.length > 0) {
      return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
    }
    return { clientX: e.clientX, clientY: e.clientY };
  };

  const handlePointerDown = (e, id) => {
    if (view === 'matrix') return;
    setDraggingNodeId(id);
  };

  const handlePointerMove = (e) => {
    if (!draggingNodeId || !svgRef.current) return;
    
    const { clientX, clientY } = getCoordinates(e);
    if (!clientX || !clientY) return;

    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    
    const cursorPt = pt.matrixTransform(svg.getScreenCTM().inverse());
    
    setNodes(nodes.map(n => 
      n.id === draggingNodeId ? { ...n, x: cursorPt.x, y: cursorPt.y } : n
    ));
  };

  const handlePointerUp = () => {
    setDraggingNodeId(null);
  };

  const handleMatrixCellClick = (sourceId, targetId) => {
    if (sourceId === targetId) return;

    const linkIndex = links.findIndex(l => 
      (l.source === sourceId && l.target === targetId) || 
      (l.source === targetId && l.target === sourceId)
    );

    let nextType = 1; 
    let newLinks = [...links];

    if (linkIndex >= 0) {
      const currentType = links[linkIndex].type;
      if (currentType === 1) nextType = 2; 
      else if (currentType === 2) nextType = 3; 
      else nextType = 0; 

      if (nextType === 0) {
        newLinks.splice(linkIndex, 1);
      } else {
        newLinks[linkIndex] = { ...newLinks[linkIndex], type: nextType };
      }
    } else {
      newLinks.push({ source: sourceId, target: targetId, type: nextType });
    }
    
    setLinks(newLinks);
  };

  const getLinkType = (id1, id2) => {
    const link = links.find(l => 
      (l.source === id1 && l.target === id2) || 
      (l.source === id2 && l.target === id1)
    );
    return link ? link.type : 0;
  };

  const resetLayout = () => {
    setNodes(INITIAL_NODES);
    setLinks(INITIAL_LINKS);
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-full app-container" style={{ backgroundColor: COLORS.background }}>
      <style>{globalStyles}</style>
      
      {/* SIDEBAR */}
      <div className="w-full md:w-80 shadow-2xl z-20 flex flex-col shrink-0" style={{ backgroundColor: COLORS.primary, color: 'white' }}>
        <div className="p-6 border-b border-white/20">
          <h1 className="text-xl font-bold mb-2 uppercase tracking-wide">
            Programa <br/><span style={{ color: COLORS.secondary }}>Arquitectónico</span>
          </h1>
          <p className="text-xs text-gray-300">
            Diagrama Interactivo.<br/>
            Comedor como núcleo.
          </p>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <div className="mb-6">
            <h2 className="text-xs font-semibold mb-3 text-gray-400 uppercase">Vistas</h2>
            <div className="space-y-2 text-sm">
              <button onClick={() => setView('bubble')} className={`w-full flex items-center p-3 rounded-lg transition-colors ${view === 'bubble' ? 'bg-white text-blue-900 font-bold' : 'hover:bg-white/10'}`}>
                <Circle size={18} className="mr-3" /> Burbujas
              </button>
              <button onClick={() => setView('flow')} className={`w-full flex items-center p-3 rounded-lg transition-colors ${view === 'flow' ? 'bg-white text-blue-900 font-bold' : 'hover:bg-white/10'}`}>
                <Network size={18} className="mr-3" /> Flujos
              </button>
              <button onClick={() => setView('matrix')} className={`w-full flex items-center p-3 rounded-lg transition-colors ${view === 'matrix' ? 'bg-white text-blue-900 font-bold' : 'hover:bg-white/10'}`}>
                <Grid size={18} className="mr-3" /> Matriz Adyacencia
              </button>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-xs font-semibold mb-3 text-gray-400 uppercase">Zonificación</h2>
            <div className="space-y-2 text-xs">
              {Object.entries(ZONES_INFO).map(([key, label]) => (
                <div key={key} className="flex items-center">
                  <span className="w-3 h-3 rounded-full mr-2 shrink-0" style={{ backgroundColor: COLORS.zones[key] }}></span>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold mb-3 text-gray-400 uppercase">Flujos</h2>
            <div className="space-y-3 text-xs">
              <div className="flex items-center">
                <svg width="30" height="4" className="mr-2 shrink-0"><line x1="0" y1="2" x2="30" y2="2" stroke={COLORS.links[1]} strokeWidth="3" /></svg>
                <span>Directa (Click 1)</span>
              </div>
              <div className="flex items-center">
                <svg width="30" height="4" className="mr-2 shrink-0"><line x1="0" y1="2" x2="30" y2="2" stroke={COLORS.links[2]} strokeWidth="2" strokeDasharray="4,4" /></svg>
                <span>Indirecta (Click 2)</span>
              </div>
              <div className="flex items-center">
                <svg width="30" height="4" className="mr-2 shrink-0"><line x1="0" y1="2" x2="30" y2="2" stroke={COLORS.links[3]} strokeWidth="2" strokeDasharray="2,2" /></svg>
                <span>Servicio (Click 3)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-white/20">
          <button onClick={resetLayout} className="w-full flex items-center justify-center p-2 rounded bg-white/10 hover:bg-white/20 transition-colors text-sm">
            <RefreshCw size={14} className="mr-2" /> Restablecer
          </button>
        </div>
      </div>

      {/* CANVAS */}
      <div 
        className="flex-1 relative overflow-hidden h-full touch-none" 
        onMouseMove={handlePointerMove} 
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
        onTouchCancel={handlePointerUp}
      >
        {view !== 'matrix' && (
          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow text-xs md:text-sm font-medium text-gray-600 flex items-center z-10 pointer-events-none border border-gray-200">
            <Move size={16} className="mr-2 text-blue-500" />
            Arrastra los elementos
          </div>
        )}

        {view === 'matrix' && (
          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow text-xs md:text-sm font-medium text-gray-600 flex items-center z-10 pointer-events-none border border-gray-200">
            <Settings2 size={16} className="mr-2 text-blue-500" />
            Haz clic en las celdas para editar
          </div>
        )}

        {(view === 'bubble' || view === 'flow') && (
          <svg 
            ref={svgRef} 
            className="w-full h-full cursor-grab active:cursor-grabbing"
            viewBox="0 0 1000 700"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <marker id="arrow-1" viewBox="0 0 10 10" refX="25" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={COLORS.links[1]} /></marker>
              <marker id="arrow-2" viewBox="0 0 10 10" refX="25" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={COLORS.links[2]} /></marker>
              <marker id="arrow-3" viewBox="0 0 10 10" refX="25" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={COLORS.links[3]} /></marker>
              <filter id="drop-shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.15"/></filter>
            </defs>

            {links.map((link, idx) => {
              const sourceNode = nodes.find(n => n.id === link.source);
              const targetNode = nodes.find(n => n.id === link.target);
              if (!sourceNode || !targetNode) return null;
              
              const isFlow = view === 'flow';
              return (
                <line 
                  key={`link-${idx}`}
                  x1={sourceNode.x} y1={sourceNode.y} x2={targetNode.x} y2={targetNode.y}
                  stroke={COLORS.links[link.type]} strokeWidth={link.type === 1 ? (isFlow ? 2 : 3) : 2}
                  strokeDasharray={link.type === 2 ? "6,6" : link.type === 3 ? "3,3" : "none"}
                  markerEnd={isFlow ? `url(#arrow-${link.type})` : ""}
                  className="transition-all duration-300 pointer-events-none"
                />
              );
            })}

            {nodes.map(node => {
              const isHub = node.isHub;
              const bgColor = COLORS.zones[node.zone];
              
              if (view === 'bubble') {
                return (
                  <g key={node.id} transform={`translate(${node.x}, ${node.y})`}
                     onMouseDown={(e) => handlePointerDown(e, node.id)}
                     onTouchStart={(e) => handlePointerDown(e, node.id)}
                     className="cursor-pointer">
                    {isHub && <circle r={node.radius + 5} fill="none" stroke={COLORS.primary} className="pulse-hub pointer-events-none" />}
                    <circle r={node.radius} fill={bgColor} stroke={isHub ? COLORS.primary : 'white'} strokeWidth={isHub ? 4 : 2} filter="url(#drop-shadow)" className="transition-colors duration-200 hover:brightness-110" />
                    <text textAnchor="middle" y={node.radius + 20} fontSize="12" fontWeight="600" fill={COLORS.primary} className="pointer-events-none select-none drop-shadow-sm">{node.label}</text>
                    <text textAnchor="middle" y="4" fontSize={isHub ? "12" : "10"} fontWeight="bold" fill="white" className="pointer-events-none select-none">{isHub ? "NÚCLEO" : `Z${node.zone}`}</text>
                  </g>
                );
              } else {
                const width = 120, height = 40;
                return (
                  <g key={node.id} transform={`translate(${node.x - width/2}, ${node.y - height/2})`}
                     onMouseDown={(e) => handlePointerDown(e, node.id)}
                     onTouchStart={(e) => handlePointerDown(e, node.id)}
                     className="cursor-pointer">
                    <rect width={width} height={height} rx="8" fill={bgColor} stroke={isHub ? COLORS.primary : 'white'} strokeWidth={isHub ? 3 : 1} filter="url(#drop-shadow)" className="transition-colors duration-200 hover:brightness-110" />
                    <text x={width/2} y={height/2 + 4} textAnchor="middle" fontSize="10" fontWeight="600" fill="white" className="pointer-events-none select-none">{node.label}</text>
                  </g>
                );
              }
            })}
          </svg>
        )}

        {view === 'matrix' && (
          <div className="w-full h-full p-4 md:p-8 overflow-auto flex items-start justify-start bg-white relative">
            <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 inline-block min-w-max">
              <h2 className="text-xl font-bold text-gray-800 mb-6 flex items-center">
                <Settings2 className="mr-2 text-blue-500" />
                Matriz de Adyacencia Editable
              </h2>
              <table className="border-collapse">
                <thead>
                  <tr>
                    <th className="p-2 border-b-2 border-r-2 border-gray-200"></th>
                    {nodes.map(node => (
                      <th key={`col-${node.id}`} className="p-0 border-b-2 border-gray-200 w-8 md:w-10 h-32 relative">
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 origin-bottom-left -rotate-45 text-[10px] md:text-xs font-semibold whitespace-nowrap" style={{ color: COLORS.zones[node.zone] }}>{node.label}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {nodes.map((rowNode) => (
                    <tr key={`row-${rowNode.id}`}>
                      <td className="p-2 border-r-2 border-gray-200 text-[10px] md:text-xs font-semibold text-right max-w-[120px] md:max-w-[150px] truncate" style={{ color: COLORS.zones[rowNode.zone] }}>{rowNode.label}</td>
                      {nodes.map((colNode) => {
                        const linkType = getLinkType(rowNode.id, colNode.id);
                        const isSelf = rowNode.id === colNode.id;
                        let cellContent = null;
                        if (linkType === 1) cellContent = <div className="w-3 h-3 md:w-4 md:h-4 rounded-full mx-auto" style={{ backgroundColor: COLORS.links[1] }}></div>;
                        if (linkType === 2) cellContent = <div className="w-3 h-3 md:w-4 md:h-4 rounded-full mx-auto border-2" style={{ borderColor: COLORS.links[2] }}></div>;
                        if (linkType === 3) cellContent = <div className="w-0 h-0 mx-auto border-l-[6px] border-r-[6px] border-b-[10px] md:border-l-[8px] md:border-r-[8px] md:border-b-[14px] border-transparent" style={{ borderBottomColor: COLORS.links[3] }}></div>;
                        return (
                          <td 
                            key={`cell-${rowNode.id}-${colNode.id}`}
                            className={`w-8 h-8 md:w-10 md:h-10 border border-gray-100 text-center ${isSelf ? 'bg-gray-100' : 'matrix-cell bg-white'}`}
                            onClick={() => !isSelf && handleMatrixCellClick(rowNode.id, colNode.id)}
                          >
                            {!isSelf && cellContent}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}