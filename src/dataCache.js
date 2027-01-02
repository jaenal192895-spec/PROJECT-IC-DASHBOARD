const memoryCache = new Map();

export function getCache(key) {
  return memoryCache.get(key) || null;
}

export function setCache(key, value) {
  memoryCache.set(key, value);
}

export function clearCache(keys) {
  if (!keys) {
    memoryCache.clear();
    return;
  }
  keys.forEach((k) => memoryCache.delete(k));
}

export async function fetchAllRows(
  supabase,
  tableName,
  selectCols = '*',
  orderCol = 'id',
  ascending = false
) {
  let allData = [];
  let from = 0;
  const step = 1000;

  while (true) {
    let query = supabase
      .from(tableName)
      .select(selectCols)
      .range(from, from + step - 1);

    if (orderCol) {
      query = query.order(orderCol, { ascending });
    }

    const { data, error } = await query;
    if (error) {
      console.error(`Error fetchAllRows (${tableName}):`, error.message);
      break;
    }
    if (!data || data.length === 0) break;

    allData = allData.concat(data);
    if (data.length < step) break;
    from += step;
  }

  return allData;
}
