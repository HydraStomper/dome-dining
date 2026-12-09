// Drones vs. people for the one job drones do: put 18 sealed boxes on 18 tables, 4 times a day.
// US dollars. Every number has its source or is marked "estimate" so the investor can attack it openly.
// Choices are made in the workers' favour (lowest wage, short shifts) so the result survives pushback.

export const COST = {
  // People: 3 staff with trolleys, 6 tables each, inside 3.75 min (the drones' delivery window)
  workers: 3,
  hoursPerDay: 2.5,            // estimate: 75-min window + loading the trolleys + reset
  schoolDays: 180,             // US school year
  wage: 15.24,                 // BLS OOH: median food & beverage serving worker, May 2025
  benefitsShare: 0.30,         // BLS ECEC 2025: benefits are ~30% of total compensation
  wageGrowth: 0.038,           // BLS: leisure & hospitality hourly earnings +3.8% over 12 months
  // Drones: 6 heavy-lift multirotors (a 10-bowl box is ~5 kg)
  drones: 6,
  dronePrice: 4300,            // T-Drones MX860, 3–9 kg payload, 40 min at 5 kg (T-Motor shop)
  autonomyKit: 1500,           // estimate: indoor positioning + flight computer per drone
  guardsAndSpareBattery: 1200, // estimate: prop guards + one spare pack per drone
  ringAndSafety: 8000,         // estimate: charging docks in the heated ring + safety net over the aisles
  upkeepShare: 0.10,           // estimate: 10% of hardware a year for repairs and parts
  batteryLifeYears: 2.5,       // estimate: ~1 charge a school day, a pack lasts ~450 cycles
  batteryPrice: 700,           // estimate
  insurance: 2000,             // estimate, per year
  software: 2000,              // estimate, fleet software per year
  inflation: 0.02,             // upkeep, insurance, software rise 2% a year
  fleetLifeYears: 5,           // whole fleet bought again after 5 years
};

const hardware = c => c.drones * (c.dronePrice + c.autonomyKit + c.guardsAndSpareBattery);

// Cumulative cost at the end of each year 0..years (year 0 = the day you buy, before any lunch).
export function curves(years = 10, c = COST) {
  const hourly = c.wage / (1 - c.benefitsShare);
  const people = [0], drones = [hardware(c) + c.ringAndSafety];
  for (let y = 1; y <= years; y++) {
    const g = Math.pow(1 + c.wageGrowth, y - 1), f = Math.pow(1 + c.inflation, y - 1);
    people.push(people[y - 1] + c.workers * c.hoursPerDay * c.schoolDays * hourly * g);
    const yearly = (hardware(c) * c.upkeepShare + c.drones * c.batteryPrice / c.batteryLifeYears + c.insurance + c.software) * f;
    const refleet = y % c.fleetLifeYears === 0 && y < years ? hardware(c) : 0;   // bought at the end of year 5, not after the last year
    drones.push(drones[y - 1] + yearly + refleet);
  }
  return { people, drones };
}

// The first moment (in years, interpolated) people have cost more than drones, or null.
export function breakEven(years = 10, c = COST) {
  const { people, drones } = curves(years, c);
  for (let y = 1; y <= years; y++) {
    if (people[y] >= drones[y]) {
      const a = drones[y - 1] - people[y - 1], b = drones[y] - people[y];
      return y - 1 + a / (a - b);
    }
  }
  return null;
}

export const summary = (c = COST) => {
  const { people, drones } = curves(10, c);
  return {
    upfront: drones[0],
    peoplePerYear: people[1],
    dronesPerYear: drones[1] - drones[0],
    breakEven: breakEven(10, c),
    tenYear: { people: people[10], drones: drones[10], saved: people[10] - drones[10] },
  };
};

// Compostable bowls vs. washing reusable ones, 680 meals a day. Same rules: sources or "estimate".
export const DISH = {
  meals: 680,
  bowl: 0.14,                  // Tellus 24 oz compostable fibre bowl, WebstaurantStore case price
  lidAndFork: 0.14,            // estimate: compostable PLA lid + wooden fork
  carrierBoxes: 72,            // 18 kraft-card carrier boxes per block x 4
  carrierPrice: 0.60,          // estimate
  compostPickup: 2000,         // estimate, per year
  washers: 2,
  washHours: 3,                // estimate: lunch + clean-down
  washWage: 16.71,             // BLS OEWS: median dishwasher, May 2025
  machine: 25000,              // estimate: conveyor dishwasher, lasts 10 years
  waterEnergy: 3000,           // estimate, per year
  reusableSet: 6000,           // estimate: 1,000 bowls + lids + cutlery, 15% replaced a year
};

// Cumulative 10-year cost: compostable vs. washing (wash wages grow like the delivery staff's).
export function dishCurves(years = 10, d = DISH, c = COST) {
  const pack = [0], wash = [d.machine + d.reusableSet];
  const hourly = d.washWage / (1 - c.benefitsShare);
  for (let y = 1; y <= years; y++) {
    const g = Math.pow(1 + c.wageGrowth, y - 1), f = Math.pow(1 + c.inflation, y - 1);
    pack.push(pack[y - 1] + ((d.bowl + d.lidAndFork) * d.meals + d.carrierBoxes * d.carrierPrice) * c.schoolDays * f + d.compostPickup * f);
    wash.push(wash[y - 1] + d.washers * d.washHours * c.schoolDays * hourly * g + (d.waterEnergy + d.reusableSet * 0.15) * f);
  }
  return { pack, wash };
}

// The bowl+lid+fork price per meal at which compostable costs the same as washing over 10 years.
export function dishBreakEvenPrice(years = 10, d = DISH) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2, { pack, wash } = dishCurves(years, { ...d, bowl: mid, lidAndFork: 0 });
    pack[years] < wash[years] ? (lo = mid) : (hi = mid);
  }
  return lo;
}
