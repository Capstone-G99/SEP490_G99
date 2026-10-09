const root = '/api/v1';

export const API_ENDPOINTS = {
  auth: `${root}/auth`,
  users: `${root}/users`,
  roles: `${root}/roles`,
  instruments: `${root}/instruments`,
  instrumentTypes: `${root}/instrument-types`,
  instrumentModels: `${root}/instrument-models`,
  purchaseProposals: `${root}/purchase-proposals`,
  brands: `${root}/brands`,
  suppliers: `${root}/suppliers`,
  batches: `${root}/batches`,
  warehouses: `${root}/warehouses`,
  warehouseLocations: `${root}/warehouse-locations`,
  receivingRecords: `${root}/receiving/records`,
  receivingDiscrepancies: `${root}/receiving/discrepancies`,
  repairOrders: `${root}/repair-orders`,
  repairDetails: `${root}/repair-details`,
  repairParts: `${root}/repair-parts`,
  repairCosts: `${root}/repair-costs`,
  spareParts: `${root}/spare-parts`,
};
