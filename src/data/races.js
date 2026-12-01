// Street racing events. Control points are [x, z] in metres; tracks are Catmull-Rom splines.
export const RACES = [
  {
    id: 'neon', name: 'Neon Circuit', kind: 'circuit', mood: 'night', laps: 3, ai: 5, width: 16, wet: true,
    brief: 'Three laps of a rain-soaked downtown loop against five rivals. Draft, boost, take the inside line.',
    pts: [[0, 0], [150, 0], [220, 30], [240, 110], [200, 170], [120, 180], [90, 240], [20, 262], [-80, 240], [-140, 180], [-150, 90], [-100, 36]],
    traffic: 0, skill: [0.9, 1.02], prize: [6000, 3500, 2000, 1000, 600, 300], rep: [120, 80, 50, 30, 20, 10], minRep: 0
  },
  {
    id: 'highway', name: 'Sunset Highway', kind: 'sprint', mood: 'dusk', laps: 1, ai: 3, width: 19,
    brief: 'A 2.5 km point-to-point sprint through commuter traffic. Near misses refill your nitro.',
    pts: [[0, 0], [0, 300], [60, 600], [200, 850], [220, 1150], [100, 1450], [100, 1800], [250, 2100], [300, 2400]],
    traffic: 22, trafficDir: 'same', skill: [0.95, 1.05], prize: [7500, 4000, 2200, 900], rep: [140, 90, 50, 25], minRep: 0
  },
  {
    id: 'harbour', name: 'Harbour Drift Zone', kind: 'drift', mood: 'day', laps: 2, ai: 0, width: 15,
    brief: 'Solo drift event among the shipping containers. Score in the marked zones for double points.',
    pts: [[0, 0], [80, 0], [115, 28], [112, 82], [72, 112], [36, 92], [2, 114], [-42, 140], [-92, 120], [-104, 62], [-66, 30], [-40, -6]],
    zones: [[0.1, 0.28], [0.4, 0.58], [0.68, 0.9]], target: [15000, 30000, 50000], traffic: 0, prize: [3000, 5000, 8000], rep: [40, 80, 130], minRep: 60
  },
  {
    id: 'downtown', name: 'Downtown Rush', kind: 'circuit', mood: 'night', laps: 2, ai: 3, width: 20, wet: false,
    brief: 'Two laps through live two-way traffic. Stay on the left half, dodge oncoming cars when you overtake.',
    pts: [[0, 0], [260, 0], [302, 60], [262, 142], [120, 152], [80, 232], [-60, 232], [-102, 150], [-62, 60]],
    traffic: 16, trafficDir: 'both', skill: [1.0, 1.08], prize: [9000, 5000, 2500, 1200], rep: [180, 110, 60, 30], minRep: 150
  }
]
