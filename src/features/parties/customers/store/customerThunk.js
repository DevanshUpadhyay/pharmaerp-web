import { createAsyncThunk } from "@reduxjs/toolkit";

import customerService from "../services/customerService";

import { getErrorMessage } from "@/utils";

/*
|--------------------------------------------------------------------------
| Customer CRUD
|--------------------------------------------------------------------------
*/

export const createCustomer = createAsyncThunk(
  "customer/createCustomer",
  async (payload, { rejectWithValue }) => {
    try {
      const response = await customerService.createCustomer(payload);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getCustomers = createAsyncThunk(
  "customer/getCustomers",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomers(params);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getCustomerById = createAsyncThunk(
  "customer/getCustomerById",
  async (customerId, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerById(customerId);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const updateCustomer = createAsyncThunk(
  "customer/updateCustomer",
  async ({ customerId, payload }, { rejectWithValue }) => {
    try {
      const response = await customerService.updateCustomer(
        customerId,
        payload,
      );

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const deleteCustomer = createAsyncThunk(
  "customer/deleteCustomer",
  async (customerId, { rejectWithValue }) => {
    try {
      const response = await customerService.deleteCustomer(customerId);

      return {
        customerId,
        ...response.data,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/*
|--------------------------------------------------------------------------
| Customer Ledger
|--------------------------------------------------------------------------
*/

export const getCustomerLedger = createAsyncThunk(
  "customer/getCustomerLedger",
  async ({ customerId, params = {} }, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerLedger(customerId, params);

      return response.data?.data || {};
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/*
|--------------------------------------------------------------------------
| Customer Outstanding
|--------------------------------------------------------------------------
*/

export const getCustomerOutstanding = createAsyncThunk(
  "customer/getCustomerOutstanding",
  async (customerId, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerOutstanding(customerId);

      return response.data?.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/*
|--------------------------------------------------------------------------
| Customer Sales
|--------------------------------------------------------------------------
*/

export const getCustomerSales = createAsyncThunk(
  "customer/getCustomerSales",
  async ({ customerId, params = {} }, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerSales(customerId, params);

      return response.data?.data || {};
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

const normalizeCustomerHistoryResponse = (customerId, response, params = {}, itemsKeys = [], totalAmountKey, append = false) => {
  const resData = response.data?.data || {};
  let items = [];
  for (const key of itemsKeys) {
    if (Array.isArray(resData[key])) {
      items = resData[key];
      break;
    }
  }
  const meta = resData.meta || {};
  return {
    customerId,
    items,
    familyMembers: Array.isArray(resData.familyMembers) ? resData.familyMembers : [],
    total: Number(meta.total ?? items.length),
    page: Number(meta.page ?? params.page ?? 1),
    limit: Number(meta.limit ?? params.limit ?? 15),
    totalAmount: Number(meta[totalAmountKey] ?? 0),
    append,
  };
};

export const getCustomerPurchaseHistory = createAsyncThunk(
  "customer/getCustomerPurchaseHistory",
  async ({ customerId, params = {}, append = false }, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerSales(customerId, params);
      return normalizeCustomerHistoryResponse(
        customerId,
        response,
        params,
        ["data", "sales"],
        "totalSalesAmount",
        append
      );
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

export const getCustomerReturnHistory = createAsyncThunk(
  "customer/getCustomerReturnHistory",
  async ({ customerId, params = {}, append = false }, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerReturns(customerId, params);
      return normalizeCustomerHistoryResponse(
        customerId,
        response,
        params,
        ["data", "returns"],
        "totalReturnAmount",
        append
      );
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);

/*
|--------------------------------------------------------------------------
| Customer Payments
|--------------------------------------------------------------------------
*/

export const getCustomerPayments = createAsyncThunk(
  "customer/getCustomerPayments",
  async (customerId, { rejectWithValue }) => {
    try {
      const response = await customerService.getCustomerPayments(customerId);

      return response.data?.data || [];
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  },
);
