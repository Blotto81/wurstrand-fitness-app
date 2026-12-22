    function mergeField(existingValue, newValue, label) {
      const oldVal = Number(existingValue) || 0;
      const newVal = Number(newValue) || 0;

      if (newVal === 0) return oldVal;
      if (oldVal === 0) return newVal;

      const choice = confirm(
        `${label} gibt es an diesem Tag schon:

Vorhanden: ${oldVal}
Neu: ${newVal}

OK = neuen Wert übernehmen
Abbrechen = vorhandenen Wert behalten`
      );

      return choice ? newVal : oldVal;
    }

    function mergeEntries(existing, incoming) {
      return {
        date: existing.date,
        person: existing.person,
        steps: mergeField(existing.steps, incoming.steps, "Schritte"),
        bike: mergeField(existing.bike, incoming.bike, "Fahrrad-km"),
        squats: mergeField(existing.squats, incoming.squats, "Kniebeugen"),
        pushups: mergeField(existing.pushups, incoming.pushups, "Liegestütze"),
        exercise: existing.exercise || incoming.exercise
      };
    }


    // The motivation card still shows smaller intermediate targets. Only these
    // substantial monthly targets deserve a celebration.
    const WRC_PERSONAL_CELEBRATION_MARKS = [
      { key: "steps", unit: "Schritte", levels: [100000, 250000, 500000, 1000000] },
      { key: "bike", unit: "km Rad", levels: [100, 250, 500, 1000, 2500] },
      { key: "squats", unit: "Kniebeugen", levels: [250, 500, 1000, 2500, 5000, 10000] },
      { key: "pushups", unit: "Liegestütze", levels: [250, 500, 1000, 2500, 5000, 10000] }
    ];
    const wrcPersonalCelebrationsInSession = new Set();

    function wrcPersonalMonthTotals(entries, player, month) {
      const totals = { steps: 0, bike: 0, squats: 0, pushups: 0 };
      for (const entry of entries) {
        if (entry.person !== player || !entry.date?.startsWith(month)) continue;
        for (const metric of WRC_PERSONAL_CELEBRATION_MARKS) {
          totals[metric.key] += Number(entry[metric.key]) || 0;
        }
      }
      return totals;
    }

    function wrcNewPersonalCelebrations(before, after, player, month, storage) {
      if (!before || !after) return [];
      const celebrations = [];
      for (const metric of WRC_PERSONAL_CELEBRATION_MARKS) {
        // A bike total like 99.9 + 0.1 must not miss the exact milestone
        // due to floating-point rounding.
        const lower = before[metric.key] + 1e-8;
        const upper = after[metric.key] + 1e-8;
        let highest = null;
        for (const mark of metric.levels) {
          if (!(lower < mark && mark <= upper)) continue;
          const id = `wrcPersonalCelebrationV1:${player}:${month}:${metric.key}:${mark}`;
          if (wrcPersonalCelebrationsInSession.has(id)) continue;
          try {
            if (storage?.getItem(id)) continue;
            storage?.setItem(id, "1");
          } catch (error) {
            // Saving an entry must still work when browser storage is blocked.
          }
          wrcPersonalCelebrationsInSession.add(id);
          highest = { key: metric.key, mark, unit: metric.unit };
        }
        // If a large entry crosses several marks in one discipline, show
        // only the highest new mark rather than stacking celebrations.
        if (highest) celebrations.push(highest);
      }
      return celebrations;
    }
