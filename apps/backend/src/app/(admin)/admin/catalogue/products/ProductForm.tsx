'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { fetchMergedDiscounts, saveAdminDiscount, AdminDiscountRecord } from '@/lib/admin-discounts-storage';
import {
  buildRentalFromProduct,
  saveRentalOverride,
  deleteRentalOverride,
} from '@/lib/admin-rentals-services-storage';
import {
  Save,
  ArrowLeft,
  Settings,
  Info,
  Minus,
  Plus,
  Undo2,
  Redo2,
  Sparkles,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Table as TableIcon,
  Link as LinkIcon,
  Image as ImageIcon,
  Video,
  Code,
  Maximize2,
  HelpCircle,
  X,
  CheckCircle2,
  AlertCircle,
  Package,
  Layers,
  Search,
  ChevronUp,
  DollarSign,
  Check,
  Ban,
  Trash2,
  Pencil,
  RefreshCw,
  Paperclip,
  Truck,
  Gift,
  Calendar,
  FileText,
} from 'lucide-react';
import { ImageEditorField } from '@/components/admin/ImageEditorField';

export interface ProductFormData {
  id?: string;
  name: string;
  sku: string;
  riplCode?: string;
  modelNumber?: string;
  brandId: string;
  categoryId: string;
  parentCategoryId?: string;
  subCategoryId?: string;
  price: number;
  comparePrice?: number;
  shortDescription: string;
  description: string;
  targetCrops?: string;
  cropStages?: string;
  isPublished: boolean;
  isDraft: boolean;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  seName?: string;
  metaTitle?: string;
  metaKeywords?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  images?: string[];
  pictureMeta?: { url: string; displayOrder: number; alt: string; title: string }[];
  videos?: { id: string; embedUrl: string; displayOrder: number }[];
  productAttributes?: {
    id: string;
    attributeName: string;
    textPrompt: string;
    isRequired: boolean;
    allowFiltering?: boolean;
    controlType: string;
    displayOrder: number;
    validationRules: string;
    condition: string;
    values?: {
      id: string;
      attributeValueType: string;
      name: string;
      associatedProduct: string;
      rgbColor?: string;
      priceAdjustment: number;
      priceAdjustmentUsePercentage?: boolean;
      weightAdjustment: number;
      cost?: number;
      isPreSelected: boolean;
      picture: string;
      pictures?: string[];
      displayOrder: number;
    }[];
  }[];
  attributeCombinations?: {
    id: string;
    attributes: string;
    selectedValues?: Record<string, string>;
    stockQuantity: number;
    minimumStockQty?: number;
    allowOutOfStock: boolean;
    sku: string;
    manufacturerPartNumber: string;
    gtin: string;
    overriddenPrice: string;
    notifyAdminForQuantityBelow?: number;
    pictures?: string[];
  }[];
  displayOnlyAttributeImages?: boolean;
  specificationAttributes?: {
    id: string;
    attributeType: string;
    attributeName: string;
    value: string;
    allowFiltering: boolean;
    showOnProductPage: boolean;
    displayOrder: number;
  }[];
  stockQuantity?: number;
  minStockQuantity?: number;
  lowStockQuantity?: number;
  cost?: number;
  disableBuyButton?: boolean;
  callForPrice?: boolean;
  minCartQty?: number;
  maxCartQty?: number;
  productTags?: string;
  gtin?: string;
  manufacturerPartNumber?: string;
  showOnHomePage?: boolean;
  productType?: 'Simple' | 'Grouped';
  productTemplate?: 'Simple product' | 'Grouped product';
  visibleIndividually?: boolean;
  ageVerification?: boolean;
  customerRoles?: string;
  limitedToStores?: string;
  vendor?: string;
  vendorIds?: string[];
  fulfillmentMode?: 'IN_HOUSE' | 'VENDOR_DIRECT';
  requireOtherProducts?: boolean;
  requiredProductIds?: string[];
  automaticallyAddRequiredProducts?: boolean;
  allowCustomerReviews?: boolean;
  availableStartDate?: string;
  availableEndDate?: string;
  markAsNew?: boolean;
  adminComment?: string;
  disableWishlistButton?: boolean;
  availableForPreOrder?: boolean;
  customerEntersPrice?: boolean;
  taxExempt?: boolean;
  taxCategory?: string;
  hsnCode?: string;
  gstDisplayName?: string;
  gstRate?: number;
  cgstRate?: number;
  sgstRate?: number;
  handlingFee?: number;
  showGstOnInvoice?: boolean;
  showHsnOnInvoice?: boolean;
  isShippingEnabled?: boolean;
  weight?: number;
  length?: number;
  width?: number;
  height?: number;
  freeShipping?: boolean;
  shipSeparately?: boolean;
  additionalShippingCharge?: number;
  deliveryDate?: string;
  isGiftCard?: boolean;
  giftCardType?: 'Virtual' | 'Physical';
  overriddenGiftCardAmount?: number | string;
  isRental?: boolean;
  rentalPeriodLength?: number | string;
  rentalPeriod?: 'Days' | 'Weeks' | 'Months' | 'Years';
  isRentService?: boolean;
  servicePeriodLength?: number | string;
  servicePeriod?: 'Hours' | 'Days' | 'Weeks' | 'Months' | 'Acres';
}

interface ProductFormProps {
  initialValues?: Partial<ProductFormData>;
  categories: { id: string; name: string; parentId?: string | null }[];
  brands: { id: string; name: string }[];
  onSave: (data: ProductFormData, continueEditing?: boolean) => Promise<void>;
  saving: boolean;
  isEdit?: boolean;
  externalAdvancedMode?: boolean;
  onToggleAdvancedMode?: (nextMode: boolean) => void;
}

export function ProductForm({
  initialValues,
  categories,
  brands,
  onSave,
  saving,
  isEdit = false,
  externalAdvancedMode,
  onToggleAdvancedMode,
}: ProductFormProps) {
  const parentCategories = categories.filter((c) => !c.parentId);
  const childCategories = categories.filter((c) => Boolean(c.parentId));

  // Resolve initial parentCategoryId and subCategoryId
  const resolveInitialCategoryHierarchy = () => {
    const rawCatId = initialValues?.categoryId || '';
    const rawParentId =
      initialValues?.parentCategoryId ||
      (initialValues as any)?.parentCategory?.id ||
      '';
    const rawSubId =
      initialValues?.subCategoryId ||
      (initialValues as any)?.subCategory?.id ||
      '';

    let pId = rawParentId;
    let sId = rawSubId;

    if (!pId && rawCatId) {
      const found = categories.find((c) => c.id === rawCatId);
      if (found) {
        pId = found.id;
      }
    }

    if (!pId) {
      pId = parentCategories[0]?.id || categories[0]?.id || 'cat-machinery';
    }

    if (!sId) {
      const firstSub = childCategories.find((c) => c.parentId === pId);
      if (firstSub) {
        sId = firstSub.id;
      }
    }

    return { parentCategoryId: pId, subCategoryId: sId };
  };

  const initialHierarchy = resolveInitialCategoryHierarchy();

  // Main form state — all checkboxes defaulted to unchecked (false) while preserving full functionality
  const [formData, setFormData] = useState<ProductFormData>({
    id: initialValues?.id,
    name: initialValues?.name || '',
    sku: initialValues?.sku || `AGP-${Math.floor(1000 + Math.random() * 9000)}`,
    riplCode: initialValues?.riplCode || (initialValues as any)?.variants?.[0]?.riplCode || '',
    modelNumber: initialValues?.modelNumber || (initialValues as any)?.variants?.[0]?.title || '',
    brandId: initialValues?.brandId || (brands[0]?.id || 'br-agripro'),
    categoryId: initialHierarchy.parentCategoryId,
    parentCategoryId: initialHierarchy.parentCategoryId,
    subCategoryId: initialHierarchy.subCategoryId,
    price: initialValues?.price !== undefined ? initialValues.price : 0,
    comparePrice: initialValues?.comparePrice || 0,
    shortDescription: initialValues?.shortDescription || '',
    description: initialValues?.description || '',
    targetCrops: initialValues?.targetCrops || 'Paddy, Cotton, Sugarcane',
    cropStages: initialValues?.cropStages || '1, 2, 3',
    isPublished: initialValues?.isPublished !== undefined ? Boolean(initialValues.isPublished) : true,
    isDraft: Boolean(initialValues?.isDraft),
    isFeatured: Boolean(initialValues?.isFeatured),
    isBestSeller: Boolean(initialValues?.isBestSeller),
    seName: initialValues?.seName || (initialValues as any)?.slug || '',
    metaTitle: initialValues?.metaTitle || '',
    metaKeywords: initialValues?.metaKeywords || '',
    metaDescription: initialValues?.metaDescription || '',
    canonicalUrl: initialValues?.canonicalUrl || '',
    images: initialValues?.images || [
      'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=400&q=80',
    ],
    pictureMeta:
      initialValues?.pictureMeta && initialValues.pictureMeta.length > 0
        ? initialValues.pictureMeta
        : (
            initialValues?.images || [
              'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=400&q=80',
            ]
          ).map((url, idx) => ({
            url,
            displayOrder: idx,
            alt: '',
            title: '',
          })),
    videos: initialValues?.videos || [],
    productAttributes: initialValues?.productAttributes || [],
    attributeCombinations: initialValues?.attributeCombinations || [],
    displayOnlyAttributeImages: Boolean(initialValues?.displayOnlyAttributeImages),
    specificationAttributes: initialValues?.specificationAttributes || [],
    stockQuantity:
      initialValues?.stockQuantity !== undefined
        ? initialValues.stockQuantity
        : (initialValues as any)?.variants?.[0]?.stockQuantity !== undefined
        ? (initialValues as any).variants[0].stockQuantity
        : 25,
    minStockQuantity:
      initialValues?.minStockQuantity !== undefined
        ? Number(initialValues.minStockQuantity)
        : (initialValues as any)?.lowStockQuantity !== undefined
        ? Number((initialValues as any).lowStockQuantity)
        : (initialValues as any)?.minOrderQty !== undefined
        ? Number((initialValues as any).minOrderQty)
        : initialValues?.minCartQty !== undefined
        ? Number(initialValues.minCartQty)
        : 1,
    lowStockQuantity:
      initialValues?.lowStockQuantity !== undefined
        ? Number(initialValues.lowStockQuantity)
        : initialValues?.minStockQuantity !== undefined
        ? Number(initialValues.minStockQuantity)
        : (initialValues as any)?.minOrderQty !== undefined
        ? Number((initialValues as any).minOrderQty)
        : 1,
    cost: initialValues?.cost ?? Math.round((initialValues?.price || 0) * 0.78),
    disableBuyButton: Boolean(initialValues?.disableBuyButton),
    disableWishlistButton: Boolean(initialValues?.disableWishlistButton),
    availableForPreOrder: Boolean(initialValues?.availableForPreOrder),
    callForPrice: Boolean(initialValues?.callForPrice),
    customerEntersPrice: Boolean(initialValues?.customerEntersPrice),
    taxExempt: Boolean(initialValues?.taxExempt),
    taxCategory: initialValues?.taxCategory || 'Agricultural Essentials (5% GST)',
    hsnCode: initialValues?.hsnCode || (initialValues as any)?.hsn || '8432.29',
    gstDisplayName: initialValues?.gstDisplayName || 'SGST/UTGST + CGST',
    gstRate: initialValues?.gstRate !== undefined ? Number(initialValues.gstRate) : 5,
    cgstRate: initialValues?.cgstRate !== undefined ? Number(initialValues.cgstRate) : 2.5,
    sgstRate: initialValues?.sgstRate !== undefined ? Number(initialValues.sgstRate) : 2.5,
    handlingFee: Number(initialValues?.handlingFee || 0),
    showGstOnInvoice: initialValues?.showGstOnInvoice !== undefined ? Boolean(initialValues.showGstOnInvoice) : true,
    showHsnOnInvoice: initialValues?.showHsnOnInvoice !== undefined ? Boolean(initialValues.showHsnOnInvoice) : true,
    isShippingEnabled: initialValues?.isShippingEnabled !== undefined ? Boolean(initialValues.isShippingEnabled) : true,
    weight: initialValues?.weight ?? 5,
    length: initialValues?.length ?? 35,
    width: initialValues?.width ?? 25,
    height: initialValues?.height ?? 20,
    freeShipping: Boolean(initialValues?.freeShipping),
    shipSeparately: Boolean(initialValues?.shipSeparately),
    additionalShippingCharge: initialValues?.additionalShippingCharge || 0,
    deliveryDate: initialValues?.deliveryDate || '1-2 days',
    isGiftCard: Boolean(initialValues?.isGiftCard),
    giftCardType: initialValues?.giftCardType || 'Virtual',
    overriddenGiftCardAmount: initialValues?.overriddenGiftCardAmount || '',
    isRental: Boolean(initialValues?.isRental),
    rentalPeriodLength: initialValues?.rentalPeriodLength || '',
    rentalPeriod: (initialValues?.rentalPeriod as any) || 'Days',
    isRentService: Boolean(initialValues?.isRentService),
    servicePeriodLength: initialValues?.servicePeriodLength || '',
    servicePeriod: (initialValues?.servicePeriod as any) || 'Days',
    minCartQty: initialValues?.minCartQty || 1,
    maxCartQty: initialValues?.maxCartQty || 100,
    productTags: initialValues?.productTags || 'agriculture, certified, farming',
    gtin: initialValues?.gtin || '8901234560011',
    manufacturerPartNumber: initialValues?.manufacturerPartNumber || `${initialValues?.sku || 'AGP'}-IND`,
    showOnHomePage: Boolean(initialValues?.showOnHomePage),
    productType: initialValues?.productType || 'Simple',
    productTemplate: initialValues?.productTemplate || 'Simple product',
    visibleIndividually: initialValues?.visibleIndividually !== undefined ? Boolean(initialValues.visibleIndividually) : true,
    ageVerification: Boolean(initialValues?.ageVerification),
    customerRoles: initialValues?.customerRoles || '',
    limitedToStores: initialValues?.limitedToStores || '',
    vendor: initialValues?.vendor || 'Agri-Mart Direct',
    vendorIds: Array.isArray(initialValues?.vendorIds) ? initialValues.vendorIds : [],
    fulfillmentMode: initialValues?.fulfillmentMode || 'IN_HOUSE',
    requireOtherProducts: Boolean(initialValues?.requireOtherProducts),
    requiredProductIds: Array.isArray(initialValues?.requiredProductIds)
      ? initialValues.requiredProductIds
      : [],
    automaticallyAddRequiredProducts: Boolean(initialValues?.automaticallyAddRequiredProducts),
    allowCustomerReviews: initialValues?.allowCustomerReviews !== undefined ? Boolean(initialValues.allowCustomerReviews) : true,
    availableStartDate: initialValues?.availableStartDate || '',
    availableEndDate: initialValues?.availableEndDate || '',
    markAsNew: Boolean(initialValues?.markAsNew),
    adminComment: initialValues?.adminComment || '',
  });

  // UI States — starts in Advanced mode (showing all fields); clicking shifts to Basic mode (showing only mandatory/important fields)
  const [internalAdvancedMode, setInternalAdvancedMode] = useState(true);
  const advancedMode = externalAdvancedMode !== undefined ? externalAdvancedMode : internalAdvancedMode;
  const handleToggleAdvancedMode = () => {
    const next = !advancedMode;
    setInternalAdvancedMode(next);
    if (onToggleAdvancedMode) onToggleAdvancedMode(next);
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [productInfoCollapsed, setProductInfoCollapsed] = useState(false);
  const [priceCollapsed, setPriceCollapsed] = useState(false);
  const [billingInvoiceCollapsed, setBillingInvoiceCollapsed] = useState(false);
  const [shippingCollapsed, setShippingCollapsed] = useState(false);
  const [giftCardCollapsed, setGiftCardCollapsed] = useState(false);
  const [rentalCollapsed, setRentalCollapsed] = useState(false);
  const [rentServiceCollapsed, setRentServiceCollapsed] = useState(false);
  const [seoCollapsed, setSeoCollapsed] = useState(false);

  // Multimedia (Pictures & Videos) state
  const [multimediaTab, setMultimediaTab] = useState<'pictures' | 'videos'>('pictures');
  const [editingPicIdx, setEditingPicIdx] = useState<number | null>(null);
  const [picDraft, setPicDraft] = useState<{
    url: string;
    displayOrder: number;
    alt: string;
    title: string;
  }>({ url: '', displayOrder: 0, alt: '', title: '' });
  const [newPicOrder, setNewPicOrder] = useState<number>(0);
  const [newPicAlt, setNewPicAlt] = useState<string>('');
  const [newPicTitle, setNewPicTitle] = useState<string>('');

  const [newVideoUrl, setNewVideoUrl] = useState<string>('');
  const [newVideoOrder, setNewVideoOrder] = useState<number>(0);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoDraft, setVideoDraft] = useState<{ embedUrl: string; displayOrder: number }>({
    embedUrl: '',
    displayOrder: 0,
  });
  const [videoPageSize, setVideoPageSize] = useState<number>(15);
  const [picPageSize, setPicPageSize] = useState<number>(15);
  const [picPage, setPicPage] = useState<number>(1);

  // Product Attributes state
  const [attrCollapsed, setAttrCollapsed] = useState(false);
  const [attrTab, setAttrTab] = useState<'attributes' | 'combinations'>('attributes');
  const [availableAttrNames, setAvailableAttrNames] = useState<string[]>([
    'Color',
    'Size',
    'Engine Power',
    'Tank Capacity',
    'Material',
  ]);
  const [adminAttrDefs, setAdminAttrDefs] = useState<any[]>([]);

  const resolveDefaultRgb = (valName: string, explicit?: string): string => {
    if (explicit && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(explicit.trim())) return explicit.trim();
    const n = String(valName || '').toLowerCase();
    if (n.includes('red')) return '#dc2626';
    if (n.includes('white')) return '#ffffff';
    if (n.includes('black')) return '#1e293b';
    if (n.includes('green')) return '#15803d';
    if (n.includes('blue')) return '#1d4ed8';
    if (n.includes('yellow')) return '#eab308';
    if (n.includes('grey') || n.includes('gray')) return '#475569';
    return '#64748b';
  };

  const buildDefaultValuesForAttribute = (attrName: string) => {
    const imgs = (formData.images || []).filter(Boolean);
    const matchedDef = adminAttrDefs.find(
      (a: any) => String(a.name || '').toLowerCase() === String(attrName || '').toLowerCase()
    );
    const isColor = /color/i.test(String(attrName || ''));
    if (matchedDef && Array.isArray(matchedDef.predefinedValues) && matchedDef.predefinedValues.length > 0) {
      return matchedDef.predefinedValues.map((pv: any, idx: number) => ({
        id: pv.id || `val-${Date.now()}-${idx}`,
        attributeValueType: 'Simple',
        name: pv.name,
        associatedProduct: '',
        rgbColor: isColor ? resolveDefaultRgb(pv.name, pv.rgbColor) : pv.rgbColor || '#000000',
        priceAdjustment: Number(pv.priceAdjustment || 0),
        priceAdjustmentUsePercentage: Boolean(pv.priceAdjustmentUsePercentage),
        weightAdjustment: Number(pv.weightAdjustment || 0),
        cost: Number(pv.cost ?? 0),
        isPreSelected: Boolean(pv.isPreSelected) || idx === 0,
        picture: pv.picture || imgs[idx % Math.max(1, imgs.length)] || '',
        pictures: pv.picture
          ? [pv.picture]
          : imgs[idx % Math.max(1, imgs.length)]
          ? [imgs[idx % Math.max(1, imgs.length)]]
          : [],
        displayOrder: Number(pv.displayOrder ?? idx + 1),
      }));
    }
    if (isColor) {
      const sampleColors = [
        { name: 'Red', rgbColor: '#dc2626' },
        { name: 'White', rgbColor: '#ffffff' },
        { name: 'Black', rgbColor: '#1e293b' },
      ];
      return sampleColors.map((c, idx) => ({
        id: `val-col-${Date.now()}-${idx}`,
        attributeValueType: 'Simple',
        name: c.name,
        associatedProduct: '',
        rgbColor: c.rgbColor,
        priceAdjustment: 0,
        priceAdjustmentUsePercentage: false,
        weightAdjustment: 0,
        cost: 0,
        isPreSelected: idx === 0,
        picture: imgs[idx % Math.max(1, imgs.length)] || '',
        pictures: imgs[idx % Math.max(1, imgs.length)] ? [imgs[idx % Math.max(1, imgs.length)]] : [],
        displayOrder: idx + 1,
      }));
    }
    return [];
  };
  const [attrPageSize, setAttrPageSize] = useState<number>(15);
  const [attrPage, setAttrPage] = useState<number>(1);
  const [attrModalOpen, setAttrModalOpen] = useState(false);
  const [editingAttrIdx, setEditingAttrIdx] = useState<number | null>(null);
  const [attrInfoCollapsed, setAttrInfoCollapsed] = useState(false);
  const [attrValuesCollapsed, setAttrValuesCollapsed] = useState(false);
  const [attrDraft, setAttrDraft] = useState<{
    id?: string;
    attributeName: string;
    textPrompt: string;
    isRequired: boolean;
    allowFiltering?: boolean;
    controlType: string;
    displayOrder: number;
    validationRules: any;
    condition: string;
    defaultValue?: string;
    minLength?: string;
    maxLength?: string;
    allowedFileExtensions?: string;
    maxFileSizeKb?: string;
    values: {
      id: string;
      attributeValueType: string;
      name: string;
      associatedProduct: string;
      rgbColor?: string;
      priceAdjustment: number;
      priceAdjustmentUsePercentage?: boolean;
      weightAdjustment: number;
      cost?: number;
      isPreSelected: boolean;
      picture: string;
      pictures?: string[];
      displayOrder: number;
    }[];
  }>({
    attributeName: 'Color',
    textPrompt: '',
    isRequired: false,
    allowFiltering: true,
    controlType: 'Drop-down list',
    displayOrder: 0,
    validationRules: '',
    condition: '',
    defaultValue: '',
    minLength: '',
    maxLength: '',
    allowedFileExtensions: '',
    maxFileSizeKb: '',
    values: [],
  });
  const [valModalOpen, setValModalOpen] = useState(false);
  const [editingValIdx, setEditingValIdx] = useState<number | null>(null);
  const [valPageSize, setValPageSize] = useState(15);
  const [valDraft, setValDraft] = useState<{
    attributeValueType: string;
    name: string;
    associatedProduct: string;
    rgbColor: string;
    priceAdjustment: number;
    priceAdjustmentUsePercentage: boolean;
    weightAdjustment: number;
    cost: number;
    isPreSelected: boolean;
    picture: string;
    pictures: string[];
    displayOrder: number;
  }>({
    attributeValueType: 'Simple',
    name: '',
    associatedProduct: '',
    rgbColor: '#000000',
    priceAdjustment: 0,
    priceAdjustmentUsePercentage: false,
    weightAdjustment: 0,
    cost: 0,
    isPreSelected: false,
    picture: '',
    pictures: [],
    displayOrder: 0,
  });
  const [comboModalOpen, setComboModalOpen] = useState(false);
  const [severalComboModalOpen, setSeveralComboModalOpen] = useState(false);
  const [severalComboSelections, setSeveralComboSelections] = useState<Record<string, string[]>>({});
  const [editingComboId, setEditingComboId] = useState<string | null>(null);
  const [comboDraft, setComboDraft] = useState<{
    attributes: string;
    selectedValues: Record<string, string>;
    stockQuantity: number;
    minimumStockQty: number;
    allowOutOfStock: boolean;
    sku: string;
    manufacturerPartNumber: string;
    gtin: string;
    overriddenPrice: string;
    notifyAdminForQuantityBelow: number;
    pictures: string[];
  }>({
    attributes: '',
    selectedValues: {},
    stockQuantity: 10000,
    minimumStockQty: 0,
    allowOutOfStock: false,
    sku: '',
    manufacturerPartNumber: '',
    gtin: '',
    overriddenPrice: '',
    notifyAdminForQuantityBelow: 1,
    pictures: [],
  });

  // Specification Attributes state
  const [specAttrCollapsed, setSpecAttrCollapsed] = useState(false);
  const [availableSpecAttrNames, setAvailableSpecAttrNames] = useState<string[]>([
    'Engine Power',
    'Fuel Type',
    'Working Width',
    'Tank Capacity',
    'Fabric',
    'Warranty',
  ]);
  const [availableSpecAttrMap, setAvailableSpecAttrMap] = useState<Record<string, string[]>>({
    Fabric: ['Leather', 'Cotton', 'Nylon', 'Polyester'],
    'Engine Power': ['5 HP', '7 HP', '9 HP', '12 HP'],
    'Fuel Type': ['Diesel', 'Petrol', 'Electric', 'Battery'],
    'Working Width': ['600 mm', '900 mm', '1200 mm'],
    'Tank Capacity': ['16 L', '20 L', '50 L'],
    Warranty: ['1 Year', '2 Years', '6 Months'],
  });
  const [specAttrPageSize, setSpecAttrPageSize] = useState<number>(15);
  const [specAttrPage, setSpecAttrPage] = useState<number>(1);
  const [specAttrModalOpen, setSpecAttrModalOpen] = useState(false);
  const [editingSpecAttrIdx, setEditingSpecAttrIdx] = useState<number | null>(null);
  const [specAttrDraft, setSpecAttrDraft] = useState({
    attributeType: 'Option',
    attributeName: 'Fabric',
    value: 'Leather',
    allowFiltering: false,
    showOnProductPage: true,
    displayOrder: 0,
  });

  useEffect(() => {
    fetch('/api/admin/catalogue/attributes/specification', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          const names = Array.from(
            new Set(res.data.map((a: any) => a.name).filter(Boolean))
          ) as string[];
          setAvailableSpecAttrNames(names);
          setAvailableSpecAttrMap((prev) => {
            const next = { ...prev };
            res.data.forEach((a: any) => {
              if (a.name && Array.isArray(a.options) && a.options.length > 0) {
                next[a.name] = a.options.map((o: any) => (typeof o === 'string' ? o : o.name)).filter(Boolean);
              }
            });
            return next;
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/admin/catalogue/attributes/product', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setAdminAttrDefs(res.data);
          const names = Array.from(
            new Set(res.data.map((a: any) => a.name).filter(Boolean))
          ) as string[];
          setAvailableAttrNames(names);
        }
      })
      .catch(() => {});
  }, []);
  const [sourceCodeMode, setSourceCodeMode] = useState(false);
  const [fontSize, setFontSize] = useState('16');
  const [textColor, setTextColor] = useState('#000000');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [catalogueProducts, setCatalogueProducts] = useState<{ id: string; name: string; sku: string; price?: number; images?: string[] }[]>([]);
  const [reqProductSearch, setReqProductSearch] = useState('');
  const [availableDiscounts, setAvailableDiscounts] = useState<AdminDiscountRecord[]>([]);
  const [availableVendors, setAvailableVendors] = useState<{ id: string; name: string; code: string }[]>([]);
  const [gstProfiles, setGstProfiles] = useState<any[]>([]);

  useEffect(() => {
    fetchMergedDiscounts()
      .then((list) => setAvailableDiscounts(list))
      .catch(() => {});
    fetch('/api/warehouse/portal', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.vendors)) {
          setAvailableVendors(json.vendors.filter((v: any) => v.isActive !== false));
        }
      })
      .catch(() => {});
    fetch('/api/admin/gsts', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setGstProfiles(json.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!formData.requireOtherProducts || catalogueProducts.length > 0) return;
    fetch('/api/admin/catalogue/products', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setCatalogueProducts(
            json.data.map((p: any) => ({
              id: p.id,
              name: p.name,
              sku: p.sku,
              price: p.price,
              images: p.images,
            }))
          );
        }
      })
      .catch(() => {});
  }, [formData.requireOtherProducts, catalogueProducts.length]);

  // Rich text editor ref
  const richTextRef = useRef<HTMLDivElement>(null);
  const initializedSignatureRef = useRef<string>('');
  const [richTextHtml, setRichTextHtml] = useState(
    formData.description || '<p>Enter full product specifications, warranty details, and instructions here...</p>'
  );

  // Sync formData & richTextRef when switching to a different product ID or when categories/brands first load
  useEffect(() => {
    if (!initialValues) return;
    const signature = `${initialValues.id || 'new'}|${categories.length > 0 ? 'cats' : 'nocats'}|${brands.length > 0 ? 'brands' : 'nobrands'}`;
    if (initializedSignatureRef.current === signature) return;
    initializedSignatureRef.current = signature;

    const resolved = resolveInitialCategoryHierarchy();
    const desc =
      initialValues.description ||
      initialValues.shortDescription ||
      '<p>Enter full product specifications, warranty details, and instructions here...</p>';

    setFormData((prev) => ({
      ...prev,
      id: initialValues.id ?? prev.id,
      name: initialValues.name ?? prev.name,
      sku: initialValues.sku ?? prev.sku,
      riplCode:
        initialValues.riplCode !== undefined
          ? initialValues.riplCode
          : (initialValues as any)?.variants?.[0]?.riplCode ?? prev.riplCode,
      modelNumber:
        initialValues.modelNumber !== undefined
          ? initialValues.modelNumber
          : (initialValues as any)?.variants?.[0]?.title ?? prev.modelNumber,
      brandId: initialValues.brandId || prev.brandId || brands[0]?.id || 'br-agripro',
      categoryId: resolved.parentCategoryId,
      parentCategoryId: resolved.parentCategoryId,
      subCategoryId: resolved.subCategoryId,
      price: initialValues.price !== undefined ? Number(initialValues.price) : prev.price,
      comparePrice: initialValues.comparePrice !== undefined ? Number(initialValues.comparePrice) : prev.comparePrice,
      shortDescription: initialValues.shortDescription ?? prev.shortDescription,
      description: initialValues.description ?? prev.description,
      targetCrops: initialValues.targetCrops ?? prev.targetCrops ?? 'Paddy, Cotton, Sugarcane',
      cropStages: initialValues.cropStages ?? prev.cropStages ?? '1, 2, 3',
      seName: initialValues.seName || (initialValues as any)?.slug || prev.seName,
      metaTitle: initialValues.metaTitle || `Buy ${initialValues.name || prev.name} Online | Agri-Mart India`,
      metaKeywords:
        initialValues.metaKeywords ||
        `${initialValues.name || prev.name}, ${initialValues.sku || prev.sku}, agriculture India`,
      metaDescription:
        initialValues.metaDescription ||
        initialValues.shortDescription ||
        initialValues.description ||
        prev.metaDescription,
      canonicalUrl: initialValues.canonicalUrl || prev.canonicalUrl,
      images:
        initialValues.images && initialValues.images.length > 0
          ? initialValues.images
          : prev.images,
      pictureMeta:
        initialValues.pictureMeta && initialValues.pictureMeta.length > 0
          ? initialValues.pictureMeta
          : initialValues.images && initialValues.images.length > 0
          ? initialValues.images.map((url, idx) => ({
              url,
              displayOrder: idx,
              alt: '',
              title: '',
            }))
          : prev.pictureMeta,
      videos: Array.isArray(initialValues.videos) ? initialValues.videos : prev.videos,
      productAttributes: Array.isArray(initialValues.productAttributes)
        ? initialValues.productAttributes
        : prev.productAttributes,
      attributeCombinations: Array.isArray(initialValues.attributeCombinations)
        ? initialValues.attributeCombinations
        : prev.attributeCombinations,
      displayOnlyAttributeImages:
        initialValues.displayOnlyAttributeImages !== undefined
          ? Boolean(initialValues.displayOnlyAttributeImages)
          : prev.displayOnlyAttributeImages,
      specificationAttributes: Array.isArray(initialValues.specificationAttributes)
        ? initialValues.specificationAttributes
        : prev.specificationAttributes,
      stockQuantity:
        initialValues.stockQuantity !== undefined
          ? Number(initialValues.stockQuantity)
          : (initialValues as any)?.variants?.[0]?.stockQuantity !== undefined
          ? Number((initialValues as any).variants[0].stockQuantity)
          : prev.stockQuantity,
      minStockQuantity:
        initialValues.minStockQuantity !== undefined
          ? Number(initialValues.minStockQuantity)
          : (initialValues as any)?.lowStockQuantity !== undefined
          ? Number((initialValues as any).lowStockQuantity)
          : (initialValues as any)?.minOrderQty !== undefined
          ? Number((initialValues as any).minOrderQty)
          : prev.minStockQuantity ?? 1,
      lowStockQuantity:
        initialValues.lowStockQuantity !== undefined
          ? Number(initialValues.lowStockQuantity)
          : initialValues.minStockQuantity !== undefined
          ? Number(initialValues.minStockQuantity)
          : (initialValues as any)?.minOrderQty !== undefined
          ? Number((initialValues as any).minOrderQty)
          : prev.lowStockQuantity ?? 1,
      cost:
        initialValues.cost !== undefined
          ? Number(initialValues.cost)
          : Math.round(((initialValues.price !== undefined ? Number(initialValues.price) : prev.price) || 0) * 0.78),
      taxCategory: initialValues.taxCategory || prev.taxCategory || 'Agricultural Essentials (5% GST)',
      weight: initialValues.weight !== undefined ? Number(initialValues.weight) : (prev.weight ?? 5),
      length: initialValues.length !== undefined ? Number(initialValues.length) : (prev.length ?? 35),
      width: initialValues.width !== undefined ? Number(initialValues.width) : (prev.width ?? 25),
      height: initialValues.height !== undefined ? Number(initialValues.height) : (prev.height ?? 20),
      deliveryDate: initialValues.deliveryDate || prev.deliveryDate || '1-2 days',
      gtin: initialValues.gtin || prev.gtin || '8901234560011',
      manufacturerPartNumber:
        initialValues.manufacturerPartNumber || `${initialValues.sku || prev.sku}-IND`,
      vendor: initialValues.vendor || prev.vendor || 'Agri-Mart Direct',
      vendorIds: Array.isArray(initialValues.vendorIds) ? initialValues.vendorIds : (prev.vendorIds || []),
      fulfillmentMode: initialValues.fulfillmentMode || prev.fulfillmentMode || 'IN_HOUSE',
      disableBuyButton:
        initialValues.disableBuyButton !== undefined
          ? Boolean(initialValues.disableBuyButton)
          : prev.disableBuyButton,
      disableWishlistButton:
        initialValues.disableWishlistButton !== undefined
          ? Boolean(initialValues.disableWishlistButton)
          : prev.disableWishlistButton,
      availableForPreOrder:
        initialValues.availableForPreOrder !== undefined
          ? Boolean(initialValues.availableForPreOrder)
          : prev.availableForPreOrder,
      callForPrice:
        initialValues.callForPrice !== undefined
          ? Boolean(initialValues.callForPrice)
          : prev.callForPrice,
      showOnHomePage:
        initialValues.showOnHomePage !== undefined
          ? Boolean(initialValues.showOnHomePage)
          : prev.showOnHomePage,
      visibleIndividually:
        initialValues.visibleIndividually !== undefined
          ? Boolean(initialValues.visibleIndividually)
          : prev.visibleIndividually,
      requireOtherProducts:
        initialValues.requireOtherProducts !== undefined
          ? Boolean(initialValues.requireOtherProducts)
          : prev.requireOtherProducts,
      requiredProductIds: Array.isArray(initialValues.requiredProductIds)
        ? initialValues.requiredProductIds
        : prev.requiredProductIds || [],
      automaticallyAddRequiredProducts:
        initialValues.automaticallyAddRequiredProducts !== undefined
          ? Boolean(initialValues.automaticallyAddRequiredProducts)
          : prev.automaticallyAddRequiredProducts,
      allowCustomerReviews:
        initialValues.allowCustomerReviews !== undefined
          ? Boolean(initialValues.allowCustomerReviews)
          : prev.allowCustomerReviews,
      availableStartDate:
        initialValues.availableStartDate !== undefined
          ? initialValues.availableStartDate
          : prev.availableStartDate,
      availableEndDate:
        initialValues.availableEndDate !== undefined
          ? initialValues.availableEndDate
          : prev.availableEndDate,
      markAsNew:
        initialValues.markAsNew !== undefined
          ? Boolean(initialValues.markAsNew)
          : prev.markAsNew,
      customerEntersPrice:
        initialValues.customerEntersPrice !== undefined
          ? Boolean(initialValues.customerEntersPrice)
          : prev.customerEntersPrice,
      discountIds: Array.isArray(initialValues.discountIds)
        ? initialValues.discountIds
        : prev.discountIds,
      taxExempt:
        initialValues.taxExempt !== undefined
          ? Boolean(initialValues.taxExempt)
          : prev.taxExempt,
      isShippingEnabled:
        initialValues.isShippingEnabled !== undefined
          ? Boolean(initialValues.isShippingEnabled)
          : prev.isShippingEnabled,
      freeShipping:
        initialValues.freeShipping !== undefined
          ? Boolean(initialValues.freeShipping)
          : prev.freeShipping,
      shipSeparately:
        initialValues.shipSeparately !== undefined
          ? Boolean(initialValues.shipSeparately)
          : prev.shipSeparately,
      additionalShippingCharge:
        initialValues.additionalShippingCharge !== undefined
          ? Number(initialValues.additionalShippingCharge)
          : prev.additionalShippingCharge,
      isGiftCard:
        initialValues.isGiftCard !== undefined
          ? Boolean(initialValues.isGiftCard)
          : prev.isGiftCard,
      giftCardType: initialValues.giftCardType || prev.giftCardType,
      overriddenGiftCardAmount: initialValues.overriddenGiftCardAmount || prev.overriddenGiftCardAmount,
      isRental:
        initialValues.isRental !== undefined
          ? Boolean(initialValues.isRental)
          : prev.isRental,
      rentalPeriodLength: initialValues.rentalPeriodLength || prev.rentalPeriodLength,
      rentalPeriod: (initialValues.rentalPeriod as any) || prev.rentalPeriod,
      isRentService:
        initialValues.isRentService !== undefined
          ? Boolean(initialValues.isRentService)
          : prev.isRentService,
      servicePeriodLength: initialValues.servicePeriodLength || prev.servicePeriodLength,
      servicePeriod: (initialValues.servicePeriod as any) || prev.servicePeriod,
      minCartQty: initialValues.minCartQty !== undefined ? Number(initialValues.minCartQty) : prev.minCartQty,
      maxCartQty: initialValues.maxCartQty !== undefined ? Number(initialValues.maxCartQty) : prev.maxCartQty,
      productTags: initialValues.productTags ?? prev.productTags,
      showOnHomePage:
        initialValues.showOnHomePage !== undefined
          ? Boolean(initialValues.showOnHomePage)
          : prev.showOnHomePage,
      productType: initialValues.productType || prev.productType,
      productTemplate: initialValues.productTemplate || prev.productTemplate,
      visibleIndividually:
        initialValues.visibleIndividually !== undefined
          ? Boolean(initialValues.visibleIndividually)
          : prev.visibleIndividually,
      ageVerification:
        initialValues.ageVerification !== undefined
          ? Boolean(initialValues.ageVerification)
          : prev.ageVerification,
      customerRoles: initialValues.customerRoles || prev.customerRoles,
      limitedToStores: initialValues.limitedToStores || prev.limitedToStores,
      requireOtherProducts:
        initialValues.requireOtherProducts !== undefined
          ? Boolean(initialValues.requireOtherProducts)
          : prev.requireOtherProducts,
      allowCustomerReviews:
        initialValues.allowCustomerReviews !== undefined
          ? Boolean(initialValues.allowCustomerReviews)
          : prev.allowCustomerReviews,
      availableStartDate: initialValues.availableStartDate ?? prev.availableStartDate,
      availableEndDate: initialValues.availableEndDate ?? prev.availableEndDate,
      markAsNew:
        initialValues.markAsNew !== undefined
          ? Boolean(initialValues.markAsNew)
          : prev.markAsNew,
      adminComment: initialValues.adminComment ?? prev.adminComment,
      isPublished:
        initialValues.isPublished !== undefined
          ? Boolean(initialValues.isPublished)
          : prev.isPublished,
      isDraft:
        initialValues.isDraft !== undefined
          ? Boolean(initialValues.isDraft)
          : prev.isDraft,
      isFeatured:
        initialValues.isFeatured !== undefined
          ? Boolean(initialValues.isFeatured)
          : prev.isFeatured,
      isBestSeller:
        initialValues.isBestSeller !== undefined
          ? Boolean(initialValues.isBestSeller)
          : prev.isBestSeller,
    }));

    setRichTextHtml(desc);
    if (richTextRef.current) {
      richTextRef.current.innerHTML = desc;
    }
  }, [
    initialValues?.id,
    categories.length,
    brands.length,
  ]);

  useEffect(() => {
    if (!sourceCodeMode && !productInfoCollapsed && richTextRef.current) {
      if (richTextRef.current.innerHTML !== richTextHtml) {
        richTextRef.current.innerHTML = richTextHtml;
      }
    }
  }, [sourceCodeMode, productInfoCollapsed]);

  // Validation
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Form input change handlers
  const handleChange = (field: keyof ProductFormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  // Execute rich text formatting commands
  const executeCmd = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    if (richTextRef.current) {
      setRichTextHtml(richTextRef.current.innerHTML);
      handleChange('description', richTextRef.current.innerHTML);
    }
  };

  // Save Handlers
  const handleSaveAction = async (continueEditing = false) => {
    // Validate
    const newErrors: { [key: string]: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Product name is required';
    }
    if (!formData.sku.trim()) {
      newErrors.sku = 'SKU is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      showToast('Please fill in all required fields.');
      return;
    }

    const latestDesc =
      !sourceCodeMode && richTextRef.current
        ? richTextRef.current.innerHTML
        : sourceCodeMode
        ? formData.description
        : richTextHtml;

    const selectedDiscountIds = Array.isArray(formData.discountIds) ? formData.discountIds : [];
    const appliedDiscounts = availableDiscounts.filter((d) => selectedDiscountIds.includes(d.id));

    const payload: ProductFormData & { appliedDiscounts?: AdminDiscountRecord[] } = {
      ...formData,
      discountIds: selectedDiscountIds,
      appliedDiscounts,
      price: Number(formData.price) || 0,
      comparePrice: formData.comparePrice !== undefined ? Number(formData.comparePrice) : 0,
      cost: formData.cost !== undefined ? Number(formData.cost) : 0,
      stockQuantity: formData.stockQuantity !== undefined ? Number(formData.stockQuantity) : 0,
      weight: formData.weight !== undefined ? Number(formData.weight) : 0,
      length: formData.length !== undefined ? Number(formData.length) : 0,
      width: formData.width !== undefined ? Number(formData.width) : 0,
      height: formData.height !== undefined ? Number(formData.height) : 0,
      description: latestDesc,
    };

    await onSave(payload, continueEditing);
    if (continueEditing) {
      showToast('Product saved successfully! Continue editing.');
    } else {
      showToast('Product changes saved successfully!');
    }
  };

  // Tooltip component
  const Tooltip = ({ text }: { text: string }) => (
    <span
      title={text}
      className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[#3c8dbc] text-white text-[10px] cursor-help font-bold shrink-0 select-none"
    >
      ?
    </span>
  );

  return (
    <div className="space-y-4 max-w-full text-slate-800 pb-16">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 px-4 py-2.5 rounded-lg shadow-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* TOP HEADER: Title + Back link + Save buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 pb-1">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-normal text-slate-800 tracking-tight">
            {isEdit ? `Edit product details - ${formData.name}` : 'Add a new product'}
          </h1>
          <Link
            href="/admin/catalogue/products"
            className="text-[#3c8dbc] hover:underline flex items-center gap-1 text-xs font-semibold transition"
          >
            <span className="w-4 h-4 rounded-full bg-[#3c8dbc] text-white inline-flex items-center justify-center text-[10px]">
              ←
            </span>
            <span>back to product list</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          {/* Save button */}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveAction(false)}
            className="bg-[#2585be] hover:bg-[#1f72a3] disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>

          {/* Save and Continue Edit button */}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSaveAction(true)}
            className="bg-[#2585be] hover:bg-[#1f72a3] disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save and Continue Edit'}</span>
          </button>
        </div>
      </div>

      {/* MODE SWITCHER & SETTINGS BAR */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1 pb-2">
        {/* Advanced / Basic Toggle Switch (nopCommerce style) */}
        <button
          type="button"
          onClick={handleToggleAdvancedMode}
          className={`inline-flex items-center justify-between px-2.5 py-1 rounded text-xs font-semibold border transition cursor-pointer select-none min-w-[96px] h-7 shadow-2xs ${
            advancedMode
              ? 'bg-[#2585be] border-[#2585be] text-white hover:bg-[#1f72a3]'
              : 'bg-white border-[#3c8dbc] text-[#3c8dbc] hover:bg-slate-50'
          }`}
          title={
            advancedMode
              ? 'Click to switch to Basic mode (show only mandatory & important fields)'
              : 'Click to switch to Advanced mode (show all hidden fields)'
          }
        >
          {advancedMode ? (
            <>
              <span className="text-white font-semibold text-xs">Advanced</span>
              <span className="w-3.5 h-5 rounded-xs bg-white shadow-xs ml-2" />
            </>
          ) : (
            <>
              <span className="w-3.5 h-5 rounded-xs bg-[#3c8dbc] border border-[#3c8dbc] shadow-xs mr-2" />
              <span className="text-[#3c8dbc] font-semibold text-xs">Basic</span>
            </>
          )}
        </button>

        {/* Settings Button */}
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="bg-[#00c0ef] hover:bg-[#00a7d0] text-white text-xs font-semibold px-3 py-1.5 rounded flex items-center gap-1.5 shadow-xs transition cursor-pointer h-7"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>

        {/* Active Mode Indicator */}
        <span
          className={`text-[11px] px-2.5 py-1 rounded border font-medium ${
            advancedMode
              ? 'bg-blue-50 text-blue-700 border-blue-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {advancedMode
            ? 'Advanced mode: Showing all product fields & sections (click Advanced to switch to Basic)'
            : 'Basic mode: Showing only mandatory & important fields (click Basic to show all hidden fields)'}
        </span>
      </div>

      {/* PRODUCT INFO CARD */}
      <div className="bg-white rounded border border-[#d2d6de] shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div
          onClick={() => setProductInfoCollapsed(!productInfoCollapsed)}
          className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
        >
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
            <span className="font-serif italic font-bold text-slate-700 text-sm">i</span>
            <span>Product info</span>
          </div>
          <button
            type="button"
            className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
          >
            {productInfoCollapsed ? (
              <Plus className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Card Body */}
        {!productInfoCollapsed && (
          <div className="p-4 sm:p-6 space-y-5 text-xs text-slate-700">
            {/* FORM FIELDS */}
            <div className="space-y-4 max-w-4xl">
              {/* Product name */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center gap-1 font-medium text-slate-700">
                  <span>Product name</span>
                  <Tooltip text="The name of the product that will be displayed across the website." />
                </div>
                <div className="sm:col-span-9 relative">
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="Enter product title..."
                    className={`w-full text-xs px-2.5 py-2 pr-7 rounded border ${
                      errors.name ? 'border-red-500 bg-red-50/20' : 'border-[#d2d6de]'
                    } focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none`}
                  />
                  <span className="absolute right-2.5 top-2.5 text-red-500 font-bold text-sm pointer-events-none">
                    *
                  </span>
                  {errors.name && (
                    <p className="text-[11px] text-red-500 mt-0.5">{errors.name}</p>
                  )}
                </div>
              </div>

              {/* Short description */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                <div className="sm:col-span-3 flex items-center gap-1 font-medium text-slate-700 pt-1.5">
                  <span>Short description</span>
                  <Tooltip text="Short description displayed on category grids, search results, and catalog summaries." />
                </div>
                <div className="sm:col-span-9">
                  <textarea
                    rows={4}
                    value={formData.shortDescription}
                    onChange={(e) => handleChange('shortDescription', e.target.value)}
                    placeholder="Enter a concise product overview..."
                    className="w-full text-xs p-2.5 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none resize-y"
                  />
                </div>
              </div>

              {/* Full description with WYSIWYG Toolbar */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                <div className="sm:col-span-3 flex items-center gap-1 font-medium text-slate-700 pt-1.5">
                  <span>Full description</span>
                  <Tooltip text="Full description displayed on the public product details page with rich formatting." />
                </div>

                <div className="sm:col-span-9">
                  <div className="border border-[#d2d6de] rounded overflow-hidden bg-white shadow-2xs">
                    {/* Rich text WYSIWYG Toolbar */}
                    <div className="bg-[#f4f6f9] border-b border-slate-200 p-1 flex flex-wrap items-center gap-1 text-slate-700 select-none">
                      {/* Undo / Redo */}
                      <button
                        type="button"
                        onClick={() => executeCmd('undo')}
                        title="Undo"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => executeCmd('redo')}
                        title="Redo"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => executeCmd('removeFormat')}
                        title="Clear Formatting"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-300 mx-0.5" />

                      {/* Bold / Italic / Underline / Strike */}
                      <button
                        type="button"
                        onClick={() => executeCmd('bold')}
                        title="Bold"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-800 font-bold transition"
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => executeCmd('italic')}
                        title="Italic"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-800 italic transition"
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => executeCmd('underline')}
                        title="Underline"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-800 underline transition"
                      >
                        <Underline className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => executeCmd('strikeThrough')}
                        title="Strikethrough"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-800 transition"
                      >
                        <Strikethrough className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-300 mx-0.5" />

                      {/* Font size */}
                      <select
                        value={fontSize}
                        onChange={(e) => {
                          setFontSize(e.target.value);
                          executeCmd('fontSize', e.target.value === '16' ? '3' : '4');
                        }}
                        className="text-[11px] px-1.5 py-1 rounded border border-slate-300 bg-white outline-none cursor-pointer"
                        title="Font Size"
                      >
                        <option value="12">12</option>
                        <option value="14">14</option>
                        <option value="16">16</option>
                        <option value="18">18</option>
                        <option value="20">20</option>
                        <option value="24">24</option>
                      </select>

                      {/* Text Color Indicator */}
                      <div className="relative flex items-center">
                        <label
                          htmlFor="richTextColor"
                          className="px-1.5 py-0.5 hover:bg-slate-200 rounded cursor-pointer font-bold flex items-center gap-0.5 text-xs text-amber-600"
                          title="Text Color"
                        >
                          <span>A</span>
                          <span className="text-[9px]">▾</span>
                        </label>
                        <input
                          id="richTextColor"
                          type="color"
                          value={textColor}
                          onChange={(e) => {
                            setTextColor(e.target.value);
                            executeCmd('foreColor', e.target.value);
                          }}
                          className="opacity-0 w-0 h-0 absolute pointer-events-none"
                        />
                      </div>

                      <div className="h-4 w-px bg-slate-300 mx-0.5" />

                      {/* Lists */}
                      <button
                        type="button"
                        onClick={() => executeCmd('insertUnorderedList')}
                        title="Bullet List"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => executeCmd('insertOrderedList')}
                        title="Numbered List"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <ListOrdered className="w-3.5 h-3.5" />
                      </button>

                      {/* Alignment */}
                      <button
                        type="button"
                        onClick={() => executeCmd('justifyLeft')}
                        title="Align Left"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <AlignLeft className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-300 mx-0.5" />

                      {/* Insert Table */}
                      <button
                        type="button"
                        onClick={() =>
                          executeCmd(
                            'insertHTML',
                            '<table border="1" style="width:100%; border-collapse:collapse; margin:8px 0;"><tr><th style="padding:4px;border:1px solid #ccc;">Header 1</th><th style="padding:4px;border:1px solid #ccc;">Header 2</th></tr><tr><td style="padding:4px;border:1px solid #ccc;">Data 1</td><td style="padding:4px;border:1px solid #ccc;">Data 2</td></tr></table>'
                          )
                        }
                        title="Insert Table"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <TableIcon className="w-3.5 h-3.5" />
                      </button>

                      {/* Link */}
                      <button
                        type="button"
                        onClick={() => {
                          const url = prompt('Enter link URL:');
                          if (url) executeCmd('createLink', url);
                        }}
                        title="Insert Link"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <LinkIcon className="w-3.5 h-3.5" />
                      </button>

                      {/* Image */}
                      <button
                        type="button"
                        onClick={() => {
                          const url = prompt('Enter image URL:');
                          if (url) executeCmd('insertImage', url);
                        }}
                        title="Insert Image"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </button>

                      {/* Horizontal Rule */}
                      <button
                        type="button"
                        onClick={() => executeCmd('insertHorizontalRule')}
                        title="Horizontal Line"
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-700 transition"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>

                      <div className="h-4 w-px bg-slate-300 mx-0.5" />

                      {/* Source Code Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          if (sourceCodeMode && richTextRef.current) {
                            richTextRef.current.innerHTML = formData.description;
                            setRichTextHtml(formData.description);
                          }
                          setSourceCodeMode(!sourceCodeMode);
                        }}
                        title="HTML Source Code Mode"
                        className={`p-1.5 rounded transition ${
                          sourceCodeMode
                            ? 'bg-blue-600 text-white'
                            : 'hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Code className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Rich text Content Area */}
                    {sourceCodeMode ? (
                      <textarea
                        rows={8}
                        value={formData.description}
                        onChange={(e) => {
                          handleChange('description', e.target.value);
                          setRichTextHtml(e.target.value);
                        }}
                        className="w-full p-3 font-mono text-xs text-slate-800 bg-slate-900 text-emerald-400 outline-none resize-y"
                      />
                    ) : (
                      <div
                        ref={richTextRef}
                        contentEditable
                        suppressContentEditableWarning
                        onInput={(e) => {
                          const html = e.currentTarget.innerHTML;
                          setRichTextHtml(html);
                          handleChange('description', html);
                        }}
                        onBlur={(e) => {
                          setRichTextHtml(e.currentTarget.innerHTML);
                          handleChange('description', e.currentTarget.innerHTML);
                        }}
                        className="min-h-[140px] p-3 text-xs text-slate-800 outline-none prose prose-xs max-w-none focus:bg-amber-50/10"
                      />
                    )}

                    {/* Bottom Resize Bar */}
                    <div className="bg-[#f9fafc] border-t border-slate-200 py-1 text-center text-slate-300 text-[10px] select-none">
                      ===
                    </div>
                  </div>
                </div>
              </div>

              {/* SKU */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                  <span>SKU</span>
                  <Tooltip text="Stock Keeping Unit (SKU) identifying this product variant." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={formData.sku}
                    onChange={(e) => handleChange('sku', e.target.value)}
                    placeholder="e.g. BAG-STR-01"
                    className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none font-mono"
                  />
                  {errors.sku && (
                    <p className="text-[11px] text-red-500 mt-0.5">{errors.sku}</p>
                  )}
                </div>
              </div>

              {/* RIPL Code & Model */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                  <span>RIPL Code</span>
                  <Tooltip text="RIPL product identification code displayed on the storefront." />
                </div>
                <div className="sm:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <input
                      type="text"
                      value={formData.riplCode || ''}
                      onChange={(e) => handleChange('riplCode', e.target.value)}
                      placeholder="e.g. RIPL028696"
                      className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 font-medium text-slate-700 whitespace-nowrap">
                      <span>Model</span>
                      <Tooltip text="Product model number/name displayed on the storefront." />
                    </div>
                    <input
                      type="text"
                      value={formData.modelNumber || ''}
                      onChange={(e) => handleChange('modelNumber', e.target.value)}
                      placeholder="e.g. AM-TEST-01"
                      className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Parent Category */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                  <span>Parent Category</span>
                  <Tooltip text="Select the parent category for this product." />
                </div>
                <div className="sm:col-span-9">
                  <select
                    value={formData.categoryId || formData.parentCategoryId}
                    onChange={(e) => {
                      const newCatId = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        categoryId: newCatId,
                        parentCategoryId: newCatId,
                        subCategoryId: '',
                      }));
                    }}
                    className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none font-medium"
                  >
                    {(() => {
                      const catMap = new Map(categories.map((c) => [c.id, c]));
                      const getFullName = (
                        cat: { id: string; name: string; parentId?: string | null },
                        seen = new Set<string>()
                      ): string => {
                        if (!cat.parentId || seen.has(cat.id)) return cat.name;
                        seen.add(cat.id);
                        const parent = catMap.get(cat.parentId);
                        if (!parent) return cat.name;
                        return `${getFullName(parent, seen)} >> ${cat.name}`;
                      };
                      return [...categories]
                        .sort((a, b) => getFullName(a).localeCompare(getFullName(b)))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {getFullName(c)}
                          </option>
                        ));
                    })()}
                  </select>
                </div>
              </div>

              {/* Manufacturers */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                  <span>Manufacturers</span>
                  <Tooltip text="Select the brand or manufacturer producing this product." />
                </div>
                <div className="sm:col-span-9">
                  <select
                    value={formData.brandId}
                    onChange={(e) => handleChange('brandId', e.target.value)}
                    className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Stock quantity & Minimum stock quantity */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                  <span>Stock quantity</span>
                  <Tooltip text="Current available inventory stock quantity across dark warehouses." />
                </div>
                <div className="sm:col-span-9 flex flex-wrap items-center gap-4 sm:gap-6">
                  <input
                    type="number"
                    min={0}
                    value={formData.stockQuantity ?? 25}
                    onChange={(e) =>
                      handleChange('stockQuantity', Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full max-w-[200px] text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                  />

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 font-medium text-slate-700 whitespace-nowrap">
                      <span>Minimum stock quantity</span>
                      <Tooltip text="Minimum stock quantity (mapped to low stock quantity & minimum selectable quantity on the storefront)." />
                    </div>
                    <input
                      type="number"
                      min={1}
                      value={formData.minStockQuantity ?? 1}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                        setFormData((prev) => ({
                          ...prev,
                          minStockQuantity: val,
                          lowStockQuantity: val,
                          minCartQty: val,
                        }));
                      }}
                      className="w-full max-w-[200px] text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Published Checkbox */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                  <span>Published</span>
                  <Tooltip text="Determines whether this product is marked as published." />
                </div>
                <div className="sm:col-span-9 flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.isPublished}
                    onChange={(e) => handleChange('isPublished', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc]"
                  />
                </div>
              </div>

              {advancedMode && (
                <>
                  {/* Product tags */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Product tags</span>
                      <Tooltip text="Product tags are keywords that products can be categorized by." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="text"
                        value={formData.productTags}
                        onChange={(e) => handleChange('productTags', e.target.value)}
                        placeholder=""
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* GTIN (global trade item number) */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>GTIN (global trade item number)</span>
                      <Tooltip text="Enter global trade item number (GTIN). These include UPC, EAN, JAN, and ISBN." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="text"
                        value={formData.gtin}
                        onChange={(e) => handleChange('gtin', e.target.value)}
                        placeholder=""
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Manufacturer part number */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Manufacturer part number</span>
                      <Tooltip text="The manufacturer's part number for this product." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="text"
                        value={formData.manufacturerPartNumber}
                        onChange={(e) => handleChange('manufacturerPartNumber', e.target.value)}
                        placeholder=""
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Show on home page */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Show on home page</span>
                      <Tooltip text="Check to display this product on your store's home page." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.showOnHomePage}
                        onChange={(e) => handleChange('showOnHomePage', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc]"
                      />
                    </div>
                  </div>

                  {/* Product type */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Product type</span>
                      <Tooltip text="Simple: one product with fixed specifications. Grouped: one parent listing with multiple model versions or variants." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={formData.productType}
                        onChange={(e) => handleChange('productType', e.target.value as any)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                      >
                        <option value="Simple">Simple</option>
                        <option value="Grouped">Grouped (product with variants)</option>
                      </select>
                    </div>
                  </div>

                  {/* Product template */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Product template</span>
                      <Tooltip text="1. Simple product: Choose this when you're adding one individual product with its own specifications, images, description, and price (e.g., AgriPro 7HP Multi-Speed Heavy-Duty Power Weeder). 2. Grouped product: Choose this when you want to display multiple related products or models together (e.g., a group containing 5HP, 7HP, and 9HP Power Weeders)." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={formData.productTemplate}
                        onChange={(e) => handleChange('productTemplate', e.target.value as any)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                      >
                        <option value="Simple product">Simple product</option>
                        <option value="Grouped product">Grouped product</option>
                      </select>
                    </div>
                  </div>

                  {/* Visible individually */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Visible individually</span>
                      <Tooltip text="Check if the product is individually visible in catalog or search results." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.visibleIndividually}
                        onChange={(e) => handleChange('visibleIndividually', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc]"
                      />
                    </div>
                  </div>

                  {/* Vendor (Hidden per user request — kept in DOM/state) */}
                  <div
                    className="hidden grid-cols-1 sm:grid-cols-12 items-center gap-2"
                    style={{ display: 'none' }}
                    aria-hidden="true"
                  >
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Vendor</span>
                      <Tooltip text="Choose the vendor for this product." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={formData.vendor}
                        onChange={(e) => handleChange('vendor', e.target.value)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 cursor-pointer"
                      >
                        <option value="No vendor">No vendor</option>
                        <option value="Agri-Mart Direct">Agri-Mart Direct</option>
                        <option value="Bayer CropScience">Bayer CropScience</option>
                        <option value="Syngenta India">Syngenta India</option>
                        <option value="UPL Limited">UPL Limited</option>
                        <option value="IFFCO Organic">IFFCO Organic</option>
                      </select>
                    </div>
                  </div>

                  {/* Procurement Vendors & Future Aggregator Dispatch Provision */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2 pt-1">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700 pt-1">
                      <span>Procurement Vendors</span>
                      <Tooltip text="Bind one or more procurement vendors to this product. Also configures future vendor-direct dispatch provision." />
                    </div>
                    <div className="sm:col-span-9 space-y-2">
                      <div className="border border-[#d2d6de] rounded p-2.5 bg-slate-50/50 space-y-1.5 max-h-32 overflow-y-auto">
                        {availableVendors.length === 0 ? (
                          <div className="text-[11px] text-slate-500">
                            No vendors configured yet. Add vendors in Warehouse → Locations &amp; Access.
                          </div>
                        ) : (
                          availableVendors.map((v) => {
                            const selected = (formData.vendorIds || []).includes(v.id);
                            return (
                              <label key={v.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={(e) => {
                                    const next = new Set(formData.vendorIds || []);
                                    if (e.target.checked) next.add(v.id);
                                    else next.delete(v.id);
                                    handleChange('vendorIds', Array.from(next));
                                  }}
                                  className="rounded text-[#3c8dbc]"
                                />
                                <span className="font-semibold">{v.name}</span>
                                <span className="text-[10px] font-mono text-slate-500">({v.code})</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-medium text-slate-600">Dispatch Provision:</span>
                        <select
                          value={formData.fulfillmentMode || 'IN_HOUSE'}
                          onChange={(e) => handleChange('fulfillmentMode', e.target.value as 'IN_HOUSE' | 'VENDOR_DIRECT')}
                          className="text-xs px-2.5 py-1.5 rounded border border-[#d2d6de] bg-white text-slate-700"
                        >
                          <option value="IN_HOUSE">In-House / Warehouse Dispatch (Active)</option>
                          <option value="VENDOR_DIRECT">Direct Vendor Dispatch (Aggregator Provision)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Require other products */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Require other products</span>
                      <Tooltip text="Check if this product requires other specified products to be purchased along with it." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.requireOtherProducts}
                        onChange={(e) => handleChange('requireOtherProducts', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {formData.requireOtherProducts && (
                    <div className="space-y-4 pt-1">
                      {/* Required product IDs / Selector */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                        <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700 pt-2">
                          <span>Required products</span>
                          <Tooltip text="Select the products that customers must also buy along with this product." />
                        </div>
                        <div className="sm:col-span-9 relative pl-6 space-y-2.5">
                          <div className="absolute left-[7px] -top-4 bottom-0 w-px bg-[#d2d6de]" />
                          <div className="absolute left-[7px] top-4 w-4 h-px bg-[#d2d6de]" />

                          {/* Selected required products */}
                          {formData.requiredProductIds && formData.requiredProductIds.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {formData.requiredProductIds.map((reqId) => {
                                const matched = catalogueProducts.find((cp) => cp.id === reqId);
                                return (
                                  <span
                                    key={reqId}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-medium"
                                  >
                                    <span>
                                      {matched ? `${matched.name} (${matched.sku})` : reqId}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleChange(
                                          'requiredProductIds',
                                          (formData.requiredProductIds || []).filter((id) => id !== reqId)
                                        )
                                      }
                                      className="text-blue-600 hover:text-red-600 font-bold cursor-pointer"
                                      title="Remove required product"
                                    >
                                      ×
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                              Select one or more required products below.
                            </p>
                          )}

                          {/* Search & Add from catalogue */}
                          <div className="border border-[#d2d6de] rounded bg-white p-2 space-y-2">
                            <input
                              type="text"
                              value={reqProductSearch}
                              onChange={(e) => setReqProductSearch(e.target.value)}
                              placeholder="Search products by name or SKU to require..."
                              className="w-full text-xs px-2.5 py-1.5 rounded border border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                            />
                            <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                              {catalogueProducts
                                .filter((cp) => {
                                  if (cp.id === formData.id) return false;
                                  if (!reqProductSearch.trim()) return true;
                                  const q = reqProductSearch.toLowerCase();
                                  return (
                                    cp.name.toLowerCase().includes(q) ||
                                    cp.sku.toLowerCase().includes(q) ||
                                    cp.id.toLowerCase().includes(q)
                                  );
                                })
                                .slice(0, 25)
                                .map((cp) => {
                                  const isSelected = (formData.requiredProductIds || []).includes(cp.id);
                                  return (
                                    <label
                                      key={cp.id}
                                      className="flex items-center justify-between gap-2 px-2 py-1.5 hover:bg-slate-50 cursor-pointer text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          checked={isSelected}
                                          onChange={(e) => {
                                            const current = formData.requiredProductIds || [];
                                            if (e.target.checked) {
                                              handleChange('requiredProductIds', [...current, cp.id]);
                                            } else {
                                              handleChange(
                                                'requiredProductIds',
                                                current.filter((id) => id !== cp.id)
                                              );
                                            }
                                          }}
                                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#3c8dbc]"
                                        />
                                        <span className="truncate font-medium text-slate-800">
                                          {cp.name}
                                        </span>
                                      </div>
                                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                        {cp.sku}
                                      </span>
                                    </label>
                                  );
                                })}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Automatically add required products to cart */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                        <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                          <span>Automatically add these products to the cart</span>
                          <Tooltip text="Check to automatically add the required products to the customer's cart when this product is added." />
                        </div>
                        <div className="sm:col-span-9 relative flex items-center pl-6">
                          <div className="absolute left-[7px] -top-4 top-1/2 w-px bg-[#d2d6de]" />
                          <div className="absolute left-[7px] top-1/2 w-4 h-px bg-[#d2d6de]" />
                          <input
                            type="checkbox"
                            checked={Boolean(formData.automaticallyAddRequiredProducts)}
                            onChange={(e) =>
                              handleChange('automaticallyAddRequiredProducts', e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Allow customer reviews */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Allow customer reviews</span>
                      <Tooltip text="Check if customers are allowed to write reviews for this product." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.allowCustomerReviews}
                        onChange={(e) => handleChange('allowCustomerReviews', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Available start date */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Available start date</span>
                      <Tooltip text="The start of the product availability range." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="datetime-local"
                        value={formData.availableStartDate}
                        onChange={(e) => handleChange('availableStartDate', e.target.value)}
                        className="w-full max-w-[280px] text-xs px-2.5 py-1.5 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none bg-white text-slate-700"
                      />
                    </div>
                  </div>

                  {/* Available end date */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Available end date</span>
                      <Tooltip text="The end of the product availability range." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="datetime-local"
                        value={formData.availableEndDate}
                        onChange={(e) => handleChange('availableEndDate', e.target.value)}
                        className="w-full max-w-[280px] text-xs px-2.5 py-1.5 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none bg-white text-slate-700"
                      />
                    </div>
                  </div>

                  {/* Mark as new */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Mark as new</span>
                      <Tooltip text="Check to mark the product as new. It can be used to display 'New' badge." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.markAsNew}
                        onChange={(e) => handleChange('markAsNew', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Admin comment */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700 pt-1.5">
                      <span>Admin comment</span>
                      <Tooltip text="This comment is for internal use only, not displayed to customers." />
                    </div>
                    <div className="sm:col-span-9">
                      <textarea
                        rows={4}
                        value={formData.adminComment}
                        onChange={(e) => handleChange('adminComment', e.target.value)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none resize-y font-sans"
                        placeholder=""
                      />
                    </div>
                  </div>
                </>
              )}

            </div>
          </div>
        )}
      </div>

      {/* PRICE CARD */}
      <div className="bg-white rounded border border-[#d2d6de] shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div
          onClick={() => setPriceCollapsed(!priceCollapsed)}
          className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
        >
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
            <span className="font-bold text-slate-700 text-sm">₹</span>
            <span>Price (INR)</span>
          </div>
          <button
            type="button"
            className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
          >
            {priceCollapsed ? (
              <Plus className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Card Body */}
        {!priceCollapsed && (
          <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700">
            {/* Price */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                <span>Price</span>
                <Tooltip text="The retail selling price of this product in INR." />
              </div>
              <div className="sm:col-span-9 flex items-center">
                <div className="flex max-w-[200px] w-full">
                  <input
                    type="number"
                    step="any"
                    value={formData.price}
                    onChange={(e) => handleChange('price', parseFloat(e.target.value) || 0)}
                    className="w-full text-xs px-2.5 py-1.5 rounded-l border border-r-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                  />
                  <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-[#d2d6de] rounded-r font-medium select-none">
                    INR
                  </span>
                </div>
              </div>
            </div>

            {advancedMode && (
              <>
                {/* Old price */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Old price</span>
                    <Tooltip text="The old price of the product in INR. If set, this price will be displayed alongside the new price." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <div className="flex max-w-[200px] w-full">
                      <input
                        type="number"
                        step="any"
                        value={formData.comparePrice ?? 0}
                        onChange={(e) => handleChange('comparePrice', parseFloat(e.target.value) || 0)}
                        className="w-full text-xs px-2.5 py-1.5 rounded-l border border-r-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                      />
                      <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-[#d2d6de] rounded-r font-medium select-none">
                        INR
                      </span>
                    </div>
                  </div>
                </div>

                {/* Product cost */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Product cost</span>
                    <Tooltip text="The cost of the product in INR for calculating profit margin. Not shown to customers." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <div className="flex max-w-[200px] w-full">
                      <input
                        type="number"
                        step="any"
                        value={formData.cost ?? 0}
                        onChange={(e) => handleChange('cost', parseFloat(e.target.value) || 0)}
                        className="w-full text-xs px-2.5 py-1.5 rounded-l border border-r-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                      />
                      <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-[#d2d6de] rounded-r font-medium select-none">
                        INR
                      </span>
                    </div>
                  </div>
                </div>

                {/* Disable buy button */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Disable buy button</span>
                    <Tooltip text="Check to disable the buy button for this product." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.disableBuyButton}
                      onChange={(e) => handleChange('disableBuyButton', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Disable wishlist button */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Disable wishlist button</span>
                    <Tooltip text="Check to disable the wishlist button for this product." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.disableWishlistButton}
                      onChange={(e) => handleChange('disableWishlistButton', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Available for pre-order */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Available for pre-order</span>
                    <Tooltip text="Check if this product is available for pre-order." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.availableForPreOrder}
                      onChange={(e) => handleChange('availableForPreOrder', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Call for price */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Call for price</span>
                    <Tooltip text="Check to show 'Call for price' instead of the price." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.callForPrice}
                      onChange={(e) => handleChange('callForPrice', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Customer enters price */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Customer enters price</span>
                    <Tooltip text="Check if customers can enter the product price (e.g. for donations or flexible payment)." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.customerEntersPrice}
                      onChange={(e) => handleChange('customerEntersPrice', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Discounts */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Discounts</span>
                    <Tooltip text="Check to apply a discount, then select a discount from the dropdown and activate it." />
                  </div>
                  <div className="sm:col-span-9">
                    {availableDiscounts.length === 0 ? (
                      <div className="w-full border border-[#d2d6de] bg-[#f4f4f4] text-slate-600 px-3 py-2 rounded text-xs leading-snug flex items-center justify-between gap-2">
                        <span>No discounts available. Create at least one discount before mapping.</span>
                        <Link
                          href="/admin/promotions/discounts/new"
                          className="text-[#2489c5] font-semibold hover:underline shrink-0"
                        >
                          + Create Discount
                        </Link>
                      </div>
                    ) : (
                      (() => {
                        const selectedIds = Array.isArray(formData.discountIds) ? formData.discountIds : [];
                        const isDiscountChecked = selectedIds.length > 0;
                        const selectedDiscounts = selectedIds
                          .map((id) => availableDiscounts.find((d) => d.id === id))
                          .filter((d): d is AdminDiscountRecord => Boolean(d));
                        const unselectedDiscounts = availableDiscounts.filter(
                          (d) => !selectedIds.includes(d.id)
                        );
                        return (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-3">
                              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={isDiscountChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const defaultId = availableDiscounts[0]?.id;
                                      handleChange('discountIds', defaultId ? [defaultId] : []);
                                    } else {
                                      handleChange('discountIds', []);
                                    }
                                  }}
                                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                                />
                                <span className="text-xs font-medium text-slate-700">Apply Discount</span>
                              </label>

                              {isDiscountChecked && (
                                <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[240px]">
                                  <select
                                    value=""
                                    onChange={(e) => {
                                      const nextId = e.target.value;
                                      if (nextId) {
                                        handleChange('discountIds', Array.from(new Set([...selectedIds, nextId])));
                                      }
                                    }}
                                    className="flex-1 min-w-[220px] text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-none text-slate-800 cursor-pointer"
                                  >
                                    <option value="">
                                      {unselectedDiscounts.length > 0
                                        ? '+ Select / add discount to stack...'
                                        : 'All available discounts selected'}
                                    </option>
                                    {availableDiscounts.map((disc) => {
                                      const valueLabel = disc.usePercentage
                                        ? `${disc.discountPercentage}%`
                                        : `₹${disc.discountAmount}`;
                                      const already = selectedIds.includes(disc.id);
                                      return (
                                        <option key={disc.id} value={disc.id} disabled={already}>
                                          {already ? '✓ ' : ''}
                                          {disc.name} ({valueLabel} • {disc.discountType}) — {disc.isActive ? 'Active' : 'Inactive'}
                                        </option>
                                      );
                                    })}
                                  </select>
                                </div>
                              )}
                            </div>

                            {isDiscountChecked && selectedDiscounts.length > 0 && (
                              <div className="border border-[#d2d6de] rounded bg-white divide-y divide-slate-100">
                                {selectedDiscounts.map((disc) => {
                                  const valueLabel = disc.usePercentage
                                    ? `${disc.discountPercentage}%`
                                    : `₹${disc.discountAmount}`;
                                  return (
                                    <div
                                      key={disc.id}
                                      className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                                    >
                                      <div className="truncate">
                                        <span className="font-semibold text-slate-800">{disc.name}</span>
                                        <span className="ml-2 text-[11px] text-slate-500">
                                          ({valueLabel} • {disc.discountType})
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated: AdminDiscountRecord = {
                                              ...disc,
                                              isActive: !disc.isActive,
                                            };
                                            saveAdminDiscount(updated);
                                            const nextAvail = availableDiscounts.map((d) =>
                                              d.id === updated.id ? updated : d
                                            );
                                            setAvailableDiscounts(nextAvail);
                                            const targetProdId = formData.id || initialValues?.id;
                                            if (targetProdId) {
                                              const nextApplied = nextAvail.filter((d) =>
                                                selectedIds.includes(d.id)
                                              );
                                              fetch(`/api/admin/catalogue/products/${encodeURIComponent(targetProdId)}`, {
                                                method: 'PUT',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                  discountIds: selectedIds,
                                                  appliedDiscounts: nextApplied,
                                                }),
                                              }).catch(() => {});
                                            }
                                          }}
                                          className={`px-2.5 py-1 rounded text-[11px] font-semibold transition cursor-pointer ${
                                            disc.isActive
                                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600'
                                              : 'bg-white hover:bg-emerald-50 text-slate-700 border border-slate-300'
                                          }`}
                                          title="Click to toggle Active / Inactive status"
                                        >
                                          {disc.isActive ? 'Active' : 'Activate'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleChange(
                                              'discountIds',
                                              selectedIds.filter((id) => id !== disc.id)
                                            )
                                          }
                                          className="px-2 py-1 rounded text-[11px] text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                                          title="Remove discount"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                </div>

                {/* Tax exempt */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Tax exempt</span>
                    <Tooltip text="Tax exempt means that no tax will be calculated on the purchase of that particular product. • Checkbox checked: The product is exempt from tax. No tax will be applied during purchase. • Checkbox unchecked: Tax will be calculated according to the applicable tax rate." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.taxExempt}
                      onChange={(e) => handleChange('taxExempt', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Tax category */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                <span>Tax category</span>
                <Tooltip text="The tax category applied to calculate the tax rate for this product." />
              </div>
              <div className="sm:col-span-9">
                <select
                  value={formData.taxCategory}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleChange('taxCategory', val);
                    const matched = gstProfiles.find((g) => g.name === val);
                    if (matched) {
                      handleChange('gstDisplayName', matched.name);
                      handleChange('gstRate', Number(matched.gstRate ?? 5));
                      handleChange('cgstRate', Number(matched.cgstRate ?? 2.5));
                      handleChange('sgstRate', Number(matched.sgstRate ?? 2.5));
                      if (matched.hsnCode) handleChange('hsnCode', matched.hsnCode);
                      handleChange('showGstOnInvoice', matched.showGstOnInvoice !== false);
                      handleChange('showHsnOnInvoice', matched.showHsnOnInvoice !== false);
                    }
                  }}
                  className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 cursor-pointer"
                >
                  <option value="[None]">[None]</option>
                  {gstProfiles.map((g) => (
                    <option key={g.id} value={g.name}>
                      {g.name} ({g.taxType} • {g.gstRate}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BILLING INVOICE & GST DISPLAY OPTIONS CARD (Standalone Section) */}
      <div className="bg-white rounded border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div
          onClick={() => setBillingInvoiceCollapsed(!billingInvoiceCollapsed)}
          className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
        >
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
            <FileText className="w-4 h-4 text-slate-800" />
            <span>Billing Invoice &amp; GST Display Options</span>
          </div>
          <button
            type="button"
            className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
          >
            {billingInvoiceCollapsed ? (
              <Plus className="w-3.5 h-3.5" />
            ) : (
              <Minus className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Card Body */}
        {!billingInvoiceCollapsed && (
          <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700">
            {/* GST Profile / Display Name on Invoice */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                <span>GST Name on Invoice</span>
                <Tooltip text="Select how GST tax names and rates (percentage or flat amount) are listed on customer billing invoices for this product." />
              </div>
              <div className="sm:col-span-9">
                <select
                  value={formData.gstDisplayName || 'SGST/UTGST + CGST'}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleChange('gstDisplayName', val);
                    const matched = gstProfiles.find((g) => g.name === val || g.id === val);
                    if (matched) {
                      handleChange('taxCategory', matched.name);
                      handleChange('gstDisplayName', matched.name);
                      handleChange('gstRate', Number(matched.gstRate ?? 5));
                      handleChange('cgstRate', Number(matched.cgstRate ?? 2.5));
                      handleChange('sgstRate', Number(matched.sgstRate ?? 2.5));
                      if (matched.hsnCode) handleChange('hsnCode', matched.hsnCode);
                      handleChange('showGstOnInvoice', matched.showGstOnInvoice !== false);
                      handleChange('showHsnOnInvoice', matched.showHsnOnInvoice !== false);
                    }
                  }}
                  className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 cursor-pointer"
                >
                  <option value="SGST/UTGST + CGST">SGST / UTGST + CGST (Split Intra-State GST)</option>
                  <option value="IGST">IGST (Inter-State GST)</option>
                  {gstProfiles.map((g) => (
                    <option key={`disp-${g.id}`} value={g.name}>
                      {g.name} — {g.taxType} ({g.gstRate}%)
                    </option>
                  ))}
                  <option value="Exempt / Zero-Rated (0% GST)">Exempt / Zero-Rated (0% GST)</option>
                </select>
              </div>
            </div>

            {/* HSN / SAC Code & Handling Fee */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                <span>HSN / SAC Code</span>
                <Tooltip text="HSN or SAC code printed on the billing invoice under the Product column." />
              </div>
              <div className="sm:col-span-4">
                <input
                  type="text"
                  value={formData.hsnCode || ''}
                  onChange={(e) => handleChange('hsnCode', e.target.value)}
                  placeholder="e.g. 8432.29 or 07069030"
                  className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 font-mono"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                <span>Handling Fee (₹)</span>
              </div>
              <div className="sm:col-span-3">
                <input
                  type="number"
                  min={0}
                  value={formData.handlingFee ?? 0}
                  onChange={(e) => handleChange('handlingFee', Number(e.target.value) || 0)}
                  className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700"
                />
              </div>
            </div>

            {/* Invoice Line-Item Checkboxes */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
              <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                <span>Appear on Invoice</span>
              </div>
              <div className="sm:col-span-9 flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.showGstOnInvoice !== false}
                    onChange={(e) => handleChange('showGstOnInvoice', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                  />
                  <span>List GST Names &amp; Split Rates (SGST/UTGST &amp; CGST)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.showHsnOnInvoice !== false}
                    onChange={(e) => handleChange('showHsnOnInvoice', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                  />
                  <span>Show HSN/SAC &amp; FSN/SKU</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ADVANCED CARDS: SHIPPING, GIFT CARD, RENTAL, SEO */}
      {advancedMode && (
        <>
          {/* SHIPPING CARD */}
          <div className="bg-white rounded border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] shadow-2xs overflow-hidden">
            {/* Card Header */}
            <div
              onClick={() => setShippingCollapsed(!shippingCollapsed)}
              className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
            >
              <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
                <Truck className="w-4 h-4 text-slate-800" />
                <span>Shipping</span>
              </div>
              <button
                type="button"
                className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
              >
                {shippingCollapsed ? (
                  <Plus className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Card Body */}
            {!shippingCollapsed && (
              <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700">
                {/* Shipping enabled */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Shipping enabled</span>
                    <Tooltip text="Check if this product can be shipped to customers." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.isShippingEnabled}
                      onChange={(e) => handleChange('isShippingEnabled', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Dimensions Group: Weight, Length, Width, Height */}
                  <div className="space-y-0">
                    {/* Weight */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Weight</span>
                        <Tooltip text="The physical weight of the product." />
                      </div>
                      <div className="sm:col-span-9 relative flex items-center pl-6">
                        <div className="absolute left-[7px] -top-4 bottom-0 w-px bg-[#d2d6de]" />
                        <div className="absolute left-[7px] top-1/2 w-4 h-px bg-[#d2d6de]" />
                        <div className="flex max-w-[200px] w-full">
                          <input
                            type="number"
                            step="any"
                            value={formData.weight}
                            onChange={(e) => handleChange('weight', parseFloat(e.target.value) || 0)}
                            className="w-full text-xs px-2.5 py-1.5 rounded-tl border border-r-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                          />
                          <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-[#d2d6de] rounded-tr font-medium select-none">
                            kg
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Length */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Length</span>
                        <Tooltip text="The package length of the product." />
                      </div>
                      <div className="sm:col-span-9 relative flex items-center pl-6">
                        <div className="absolute left-[7px] 0 bottom-0 w-px bg-[#d2d6de]" />
                        <div className="flex max-w-[200px] w-full">
                          <input
                            type="number"
                            step="any"
                            value={formData.length}
                            onChange={(e) => handleChange('length', parseFloat(e.target.value) || 0)}
                            className="w-full text-xs px-2.5 py-1.5 border border-r-0 border-t-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                          />
                          <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-t-0 border-[#d2d6de] font-medium select-none">
                            cm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Width */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Width</span>
                        <Tooltip text="The package width of the product." />
                      </div>
                      <div className="sm:col-span-9 relative flex items-center pl-6">
                        <div className="absolute left-[7px] 0 bottom-0 w-px bg-[#d2d6de]" />
                        <div className="flex max-w-[200px] w-full">
                          <input
                            type="number"
                            step="any"
                            value={formData.width}
                            onChange={(e) => handleChange('width', parseFloat(e.target.value) || 0)}
                            className="w-full text-xs px-2.5 py-1.5 border border-r-0 border-t-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                          />
                          <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-t-0 border-[#d2d6de] font-medium select-none">
                            cm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Height */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Height</span>
                        <Tooltip text="The package height of the product." />
                      </div>
                      <div className="sm:col-span-9 relative flex items-center pl-6">
                        <div className="absolute left-[7px] 0 bottom-0 w-px bg-[#d2d6de]" />
                        <div className="flex max-w-[200px] w-full">
                          <input
                            type="number"
                            step="any"
                            value={formData.height}
                            onChange={(e) => handleChange('height', parseFloat(e.target.value) || 0)}
                            className="w-full text-xs px-2.5 py-1.5 rounded-bl border border-r-0 border-t-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                          />
                          <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-t-0 border-[#d2d6de] rounded-br font-medium select-none">
                            cm
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Free shipping */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Free shipping</span>
                      <Tooltip text="Check if this product qualifies for free shipping." />
                    </div>
                    <div className="sm:col-span-9 relative flex items-center pl-6">
                      <div className="absolute left-[7px] -top-4 bottom-0 w-px bg-[#d2d6de]" />
                      <div className="absolute left-[7px] top-1/2 w-4 h-px bg-[#d2d6de]" />
                      <input
                        type="checkbox"
                        checked={formData.freeShipping}
                        onChange={(e) => handleChange('freeShipping', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Ship separately */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Ship separately</span>
                      <Tooltip text="Check if this product must be shipped in its own individual parcel/box." />
                    </div>
                    <div className="sm:col-span-9 relative flex items-center pl-6">
                      <div className="absolute left-[7px] -top-4 bottom-0 w-px bg-[#d2d6de]" />
                      <div className="absolute left-[7px] top-1/2 w-4 h-px bg-[#d2d6de]" />
                      <input
                        type="checkbox"
                        checked={formData.shipSeparately}
                        onChange={(e) => handleChange('shipSeparately', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Additional shipping charge */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Additional shipping charge</span>
                      <Tooltip text="An additional fixed amount in INR charged for shipping this product." />
                    </div>
                    <div className="sm:col-span-9 relative flex items-center pl-6">
                      <div className="absolute left-[7px] -top-4 top-1/2 w-px bg-[#d2d6de]" />
                      <div className="absolute left-[7px] top-1/2 w-4 h-px bg-[#d2d6de]" />
                      <div className="flex max-w-[200px] w-full">
                        <input
                          type="number"
                          step="any"
                          value={formData.additionalShippingCharge}
                          onChange={(e) => handleChange('additionalShippingCharge', parseFloat(e.target.value) || 0)}
                          className="w-full text-xs px-2.5 py-1.5 rounded-l border border-r-0 border-[#d2d6de] focus:border-[#3c8dbc] outline-none"
                        />
                        <span className="inline-flex items-center px-3 text-xs text-slate-600 bg-white border border-[#d2d6de] rounded-r font-medium select-none">
                          INR
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Delivery date */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                      <span>Delivery date</span>
                      <Tooltip text="The delivery date options for this product." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={formData.deliveryDate}
                        onChange={(e) => handleChange('deliveryDate', e.target.value)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 cursor-pointer"
                      >
                        <option value="None">None</option>
                        <option value="1-2 days">1-2 days</option>
                        <option value="1-2 days (Express Hub)">1-2 days (Express Hub)</option>
                        <option value="2-3 days">2-3 days</option>
                        <option value="2-4 days">2-4 days</option>
                        <option value="3-5 days">3-5 days</option>
                        <option value="1 week">1 week</option>
                        <option value="2-3 weeks">2-3 weeks</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RENT A PRODUCT CARD */}
          <div className="bg-white rounded border border-[#d2d6de] shadow-2xs overflow-hidden">
            {/* Card Header */}
            <div
              onClick={() => setRentalCollapsed(!rentalCollapsed)}
              className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
            >
              <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
                <Calendar className="w-4 h-4 text-slate-800" />
                <span>Rent a Product</span>
              </div>
              <button
                type="button"
                className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
              >
                {rentalCollapsed ? (
                  <Plus className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Card Body */}
            {!rentalCollapsed && (
              <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700">
                {/* Is rent product */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Is rent product</span>
                    <Tooltip text="Check if this product is available on the Rent a Product page." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.isRental}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        handleChange('isRental', checked);
                        const prodId = formData.id || initialValues?.id;
                        if (prodId) {
                          if (checked) {
                            const rentalObj = buildRentalFromProduct({ ...formData, id: prodId, isRental: true });
                            saveRentalOverride(rentalObj);
                            fetch('/api/rentals', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify(rentalObj),
                            }).catch(() => {});
                          } else {
                            deleteRentalOverride(`rnt-${prodId}`);
                          }
                        }
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {formData.isRental && (
                  <div className="space-y-4 pt-1">
                    {/* Rental period length */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700 pt-1.5">
                        <span>Rental period length</span>
                        <Tooltip text="Enter the rental availability period length in days (e.g. 7, 30, 365)." />
                      </div>
                      <div className="sm:col-span-9 relative pl-6">
                        <div className="absolute left-[7px] -top-4 bottom-0 w-px bg-[#d2d6de]" />
                        <div className="absolute left-[7px] top-4 w-4 h-px bg-[#d2d6de]" />
                        <input
                          type="number"
                          min="1"
                          placeholder="Enter days (e.g. 30)"
                          value={formData.rentalPeriodLength || ''}
                          onChange={(e) => handleChange('rentalPeriodLength', e.target.value ? parseInt(e.target.value, 10) : '')}
                          className="w-full text-xs px-2.5 py-1.5 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                        />
                        {(!formData.rentalPeriodLength || Number(formData.rentalPeriodLength) <= 0) && (
                          <span className="block text-red-500 text-[11px] mt-1 font-normal">
                            The Rental period length field is required.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RENT A SERVICE CARD */}
          <div className="bg-white rounded border border-[#d2d6de] shadow-2xs overflow-hidden">
            {/* Card Header */}
            <div
              onClick={() => setRentServiceCollapsed(!rentServiceCollapsed)}
              className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
            >
              <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
                <Calendar className="w-4 h-4 text-slate-800" />
                <span>Rent a Service</span>
              </div>
              <button
                type="button"
                className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
              >
                {rentServiceCollapsed ? (
                  <Plus className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Card Body */}
            {!rentServiceCollapsed && (
              <div className="p-4 sm:p-6 space-y-4 text-xs text-slate-700">
                {/* Is rent service */}
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                    <span>Is rent service</span>
                    <Tooltip text="Check if this product is available on the Rent a Service page." />
                  </div>
                  <div className="sm:col-span-9 flex items-center">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.isRentService)}
                      onChange={(e) => handleChange('isRentService', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc] cursor-pointer"
                    />
                  </div>
                </div>

                {formData.isRentService && (
                  <div className="space-y-4 pt-1">
                    {/* Service period length */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700 pt-1.5">
                        <span>Service period length</span>
                        <Tooltip text="Specify the cycle length for this service (e.g. 1, 3, 7)." />
                      </div>
                      <div className="sm:col-span-9 relative pl-6">
                        <div className="absolute left-[7px] -top-4 bottom-0 w-px bg-[#d2d6de]" />
                        <div className="absolute left-[7px] top-4 w-4 h-px bg-[#d2d6de]" />
                        <input
                          type="number"
                          min="1"
                          placeholder=""
                          value={formData.servicePeriodLength || ''}
                          onChange={(e) =>
                            handleChange('servicePeriodLength', e.target.value ? parseInt(e.target.value, 10) : '')
                          }
                          className="w-full text-xs px-2.5 py-1.5 rounded border border-[#d2d6de] focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none"
                        />
                      </div>
                    </div>

                    {/* Service period */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Service period</span>
                        <Tooltip text="Choose the service cycle unit: Hours, Days, Weeks, Months, or Acres." />
                      </div>
                      <div className="sm:col-span-9 relative flex items-center pl-6">
                        <div className="absolute left-[7px] -top-4 top-1/2 w-px bg-[#d2d6de]" />
                        <div className="absolute left-[7px] top-1/2 w-4 h-px bg-[#d2d6de]" />
                        <select
                          value={formData.servicePeriod || 'Days'}
                          onChange={(e) => handleChange('servicePeriod', e.target.value as any)}
                          className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 cursor-pointer"
                        >
                          <option value="Hours">Hours</option>
                          <option value="Days">Days</option>
                          <option value="Weeks">Weeks</option>
                          <option value="Months">Months</option>
                          <option value="Acres">Acres</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SEO CARD */}
          <div className="bg-white rounded border border-[#d2d6de] shadow-2xs overflow-hidden">
            {/* Card Header */}
            <div
              onClick={() => setSeoCollapsed(!seoCollapsed)}
              className="border-b border-[#f4f4f4] px-4 py-2.5 flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
            >
              <div className="flex items-center gap-2 text-slate-800 font-semibold text-xs sm:text-sm">
                <Search className="w-4 h-4 text-slate-800" />
                <span>SEO</span>
              </div>
              <button
                type="button"
                className="p-1 text-slate-500 hover:text-slate-700 focus:outline-none"
              >
                {seoCollapsed ? (
                  <Plus className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Card Body */}
            {!seoCollapsed && (
              <div className="p-4 sm:p-6 text-xs text-slate-700">
                <div className="border border-[#d2d6de] rounded-xs bg-white">
                  {/* Tab Content Fields */}
                  <div className="p-5 sm:p-6 space-y-4">
                    {/* Search engine friendly page name */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Search engine friendly page name</span>
                        <Tooltip text="Set a search engine friendly page name such as 'the-best-product' to make your product page URL more SEO-friendly. If left empty, the product name will be used." />
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          value={formData.seName || ''}
                          onChange={(e) => handleChange('seName', e.target.value)}
                          className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700"
                        />
                      </div>
                    </div>

                    {/* Meta title */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Meta title</span>
                        <Tooltip text="The title tag is displayed on search engine results pages (SERPs) as the clickable headline for a given result." />
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          value={formData.metaTitle || ''}
                          onChange={(e) => handleChange('metaTitle', e.target.value)}
                          className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700"
                        />
                      </div>
                    </div>

                    {/* Meta keywords */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700">
                        <span>Meta keywords</span>
                        <Tooltip text="Keywords to include in product page meta tags for search engines." />
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          value={formData.metaKeywords || ''}
                          onChange={(e) => handleChange('metaKeywords', e.target.value)}
                          className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700"
                        />
                      </div>
                    </div>

                    {/* Meta description */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-medium text-slate-700 pt-2">
                        <span>Meta description</span>
                        <Tooltip text="Brief description to be included in product page meta tags for search engines." />
                      </div>
                      <div className="sm:col-span-9">
                        <textarea
                          rows={4}
                          value={formData.metaDescription || ''}
                          onChange={(e) => handleChange('metaDescription', e.target.value)}
                          className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] bg-white focus:border-[#3c8dbc] focus:ring-1 focus:ring-[#3c8dbc] outline-none text-slate-700 resize-y"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* MULTIMEDIA CARD (Pictures & Videos Tabs) */}
      <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs overflow-hidden">
        {/* Card Header */}
        <div className="px-4 py-2.5 border-b border-[#f4f4f4] flex items-center justify-between bg-white">
          <h3 className="font-normal text-slate-800 text-sm flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-slate-700" />
            <span>Multimedia</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {formData.images?.length || 0} picture(s) &bull; {formData.videos?.length || 0} video(s)
          </span>
        </div>

        {/* Tabs Bar */}
        <div className="px-4 pt-3 border-b border-[#d2d6de] flex items-center gap-1 bg-white">
          <button
            type="button"
            onClick={() => setMultimediaTab('pictures')}
            className={`px-4 py-2 text-xs transition rounded-t cursor-pointer ${
              multimediaTab === 'pictures'
                ? 'border-t-2 border-t-[#3c8dbc] border-x border-[#d2d6de] bg-white text-slate-800 font-semibold -mb-px border-b border-b-white'
                : 'text-slate-600 hover:text-slate-800 border-t-2 border-t-transparent'
            }`}
          >
            Pictures
          </button>
          <button
            type="button"
            onClick={() => setMultimediaTab('videos')}
            className={`px-4 py-2 text-xs transition rounded-t cursor-pointer ${
              multimediaTab === 'videos'
                ? 'border-t-2 border-t-[#3c8dbc] border-x border-[#d2d6de] bg-white text-slate-800 font-semibold -mb-px border-b border-b-white'
                : 'text-slate-600 hover:text-slate-800 border-t-2 border-t-transparent'
            }`}
          >
            Videos
          </button>
        </div>

        {/* Tab 1: Pictures */}
        {multimediaTab === 'pictures' && (() => {
          const currentPictures =
            formData.pictureMeta && formData.pictureMeta.length === (formData.images?.length || 0)
              ? formData.pictureMeta
              : (formData.images || []).map((url, idx) => ({
                  url,
                  displayOrder: formData.pictureMeta?.[idx]?.displayOrder ?? idx,
                  alt: formData.pictureMeta?.[idx]?.alt ?? '',
                  title: formData.pictureMeta?.[idx]?.title ?? '',
                }));

          const commitPictures = (
            nextMeta: { url: string; displayOrder: number; alt: string; title: string }[]
          ) => {
            setFormData((prev) => ({
              ...prev,
              pictureMeta: nextMeta,
              images: nextMeta.map((m) => m.url),
            }));
          };

          return (
            <div className="p-4 sm:p-5 space-y-5 text-xs text-slate-700">
              {/* Pictures Table */}
              <div className="overflow-x-auto border border-[#d2d6de] rounded-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f9f9f9] border-b border-[#d2d6de] text-slate-700 font-semibold">
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] w-[30%]">Picture</th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center w-[15%]">
                        Display order
                      </th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center w-[16%]">
                        Alt
                      </th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center w-[16%]">
                        Title
                      </th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center w-[12%]">
                        Edit
                      </th>
                      <th className="py-2.5 px-3 text-center w-[11%]">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2d6de]">
                    {currentPictures.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400">
                          No data available in table
                        </td>
                      </tr>
                    ) : (
                      currentPictures.map((pic, i) => {
                        const isEditingRow = editingPicIdx === i;
                        return (
                          <tr key={`${i}-${pic.url.slice(0, 24)}`} className="bg-white hover:bg-slate-50/50">
                            {/* Picture Cell */}
                            <td className="p-3 border-r border-[#d2d6de] align-middle">
                              {isEditingRow ? (
                                <div className="space-y-2 max-w-[260px]">
                                  <ImageEditorField
                                    value={picDraft.url}
                                    onChange={(newUrl) => {
                                      if (newUrl) {
                                        setPicDraft((d) => ({ ...d, url: newUrl }));
                                      }
                                    }}
                                    previewHeight="h-32"
                                  />
                                </div>
                              ) : (
                                <div className="relative inline-block">
                                  <img
                                    src={pic.url}
                                    alt={pic.alt || `${formData.name || 'Product'} ${i + 1}`}
                                    title={pic.title || ''}
                                    className="w-44 h-44 object-contain border border-slate-200 rounded bg-white p-1"
                                  />
                                  {i === 0 && (
                                    <span className="mt-1 inline-block text-[10px] font-semibold text-[#3c8dbc]">
                                      Main Picture
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Display order Cell */}
                            <td className="p-3 border-r border-[#d2d6de] text-center align-middle">
                              {isEditingRow ? (
                                <input
                                  type="number"
                                  value={picDraft.displayOrder}
                                  onChange={(e) =>
                                    setPicDraft((d) => ({
                                      ...d,
                                      displayOrder: parseInt(e.target.value, 10) || 0,
                                    }))
                                  }
                                  className="w-24 border border-[#d2d6de] focus:border-[#3c8dbc] outline-none rounded px-2 py-1 text-xs text-slate-800 bg-white mx-auto"
                                />
                              ) : (
                                <span className="text-slate-700">{pic.displayOrder}</span>
                              )}
                            </td>

                            {/* Alt Cell */}
                            <td className="p-3 border-r border-[#d2d6de] text-center align-middle">
                              {isEditingRow ? (
                                <input
                                  type="text"
                                  value={picDraft.alt}
                                  onChange={(e) =>
                                    setPicDraft((d) => ({ ...d, alt: e.target.value }))
                                  }
                                  placeholder="Alt text"
                                  className="w-full border border-[#d2d6de] focus:border-[#3c8dbc] outline-none rounded px-2 py-1 text-xs text-slate-800 bg-white"
                                />
                              ) : (
                                <span className="text-slate-700">{pic.alt || '-'}</span>
                              )}
                            </td>

                            {/* Title Cell */}
                            <td className="p-3 border-r border-[#d2d6de] text-center align-middle">
                              {isEditingRow ? (
                                <input
                                  type="text"
                                  value={picDraft.title}
                                  onChange={(e) =>
                                    setPicDraft((d) => ({ ...d, title: e.target.value }))
                                  }
                                  placeholder="Title"
                                  className="w-full border border-[#d2d6de] focus:border-[#3c8dbc] outline-none rounded px-2 py-1 text-xs text-slate-800 bg-white"
                                />
                              ) : (
                                <span className="text-slate-700">{pic.title || '-'}</span>
                              )}
                            </td>

                            {/* Edit / Update / Cancel Cell */}
                            <td className="p-3 border-r border-[#d2d6de] text-center align-middle">
                              {isEditingRow ? (
                                <div className="flex flex-col items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = currentPictures.map((item, idx) =>
                                        idx === i ? { ...picDraft } : item
                                      );
                                      updated.sort((a, b) => a.displayOrder - b.displayOrder);
                                      commitPictures(updated);
                                      setEditingPicIdx(null);
                                      showToast('Picture details updated.');
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-800 rounded text-xs font-normal cursor-pointer shadow-2xs w-20"
                                  >
                                    <Check className="w-3 h-3 text-slate-700" />
                                    <span>Update</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPicIdx(null)}
                                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs font-normal cursor-pointer shadow-2xs w-20"
                                  >
                                    <Ban className="w-3 h-3 text-slate-600" />
                                    <span>Cancel</span>
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPicIdx(i);
                                    setPicDraft({ ...pic });
                                  }}
                                  className="inline-flex items-center justify-center gap-1 px-3 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs font-normal cursor-pointer shadow-2xs"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                              )}
                            </td>

                            {/* Delete Cell */}
                            <td className="p-3 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = currentPictures.filter((_, idx) => idx !== i);
                                  commitPictures(next);
                                  if (editingPicIdx === i) setEditingPicIdx(null);
                                }}
                                className="inline-flex items-center justify-center gap-1 px-3 py-1 bg-white border border-[#d2d6de] hover:bg-red-50 hover:text-red-600 text-slate-700 rounded text-xs font-normal cursor-pointer shadow-2xs"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pictures Table Footer */}
              {(() => {
                const totalPics = currentPictures.length;
                const totalPages = Math.max(1, Math.ceil(totalPics / picPageSize));
                const safePage = Math.min(picPage, totalPages);
                const startIdx = totalPics === 0 ? 0 : (safePage - 1) * picPageSize + 1;
                const endIdx = Math.min(safePage * picPageSize, totalPics);
                return (
                  <div className="px-3 py-2.5 bg-white border border-[#d2d6de] rounded-xs flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="flex items-center">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPicPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 border border-[#d2d6de] rounded-l bg-white text-slate-500 disabled:opacity-50 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        className="px-2.5 py-1 border-y border-r border-[#2585be] bg-[#2585be] text-white font-medium"
                      >
                        {safePage}
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPicPage((p) => Math.min(totalPages, p + 1))}
                        className="px-2.5 py-1 border-y border-r border-[#d2d6de] rounded-r bg-white text-slate-500 disabled:opacity-50 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                      >
                        Next
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span>Show</span>
                      <select
                        value={picPageSize}
                        onChange={(e) => {
                          setPicPageSize(Number(e.target.value));
                          setPicPage(1);
                        }}
                        className="border border-[#d2d6de] rounded px-2 py-1 text-xs bg-white"
                      >
                        <option value={15}>15</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                      <span>items</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-slate-600">
                        {totalPics === 0 ? 'No records' : `${startIdx}-${endIdx} of ${totalPics} items`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev }))}
                        title="Refresh"
                        className="p-1.5 border border-[#d2d6de] rounded bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Add a new picture */}
              <div className="border border-[#d2d6de] rounded-xs bg-white overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#f4f4f4] text-xs font-normal text-slate-800 bg-white">
                  Add a new picture
                </div>
                <div className="p-4 sm:p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700 text-xs">
                      <span>Picture</span>
                      <Tooltip text="Upload one or more product pictures from your local device." />
                    </div>
                    <div className="sm:col-span-9">
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const files = Array.from(e.dataTransfer.files || []).filter((f) =>
                            f.type.startsWith('image/')
                          );
                          if (files.length === 0) return;
                          Promise.all(
                            files.map(
                              (file) =>
                                new Promise<string>((resolve) => {
                                  const reader = new FileReader();
                                  reader.onload = () => resolve(String(reader.result || ''));
                                  reader.readAsDataURL(file);
                                })
                            )
                          ).then((urls) => {
                            const validUrls = urls.filter(Boolean);
                            if (validUrls.length > 0) {
                              const baseLen = currentPictures.length;
                              const added = validUrls.map((url, idx) => ({
                                url,
                                displayOrder: baseLen + idx,
                                alt: '',
                                title: '',
                              }));
                              commitPictures([...currentPictures, ...added]);
                              showToast(`${validUrls.length} picture(s) uploaded.`);
                            }
                          });
                        }}
                        className="block w-full bg-[#eeeeee] hover:bg-[#e5e5e5] border border-slate-200 rounded py-5 px-4 text-center text-xs text-slate-700 cursor-pointer transition select-none"
                      >
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length === 0) return;
                            Promise.all(
                              files.map(
                                (file) =>
                                  new Promise<string>((resolve) => {
                                    const reader = new FileReader();
                                    reader.onload = () => resolve(String(reader.result || ''));
                                    reader.readAsDataURL(file);
                                  })
                              )
                            ).then((urls) => {
                              const validUrls = urls.filter(Boolean);
                              if (validUrls.length > 0) {
                                const baseLen = currentPictures.length;
                                const added = validUrls.map((url, idx) => ({
                                  url,
                                  displayOrder: baseLen + idx,
                                  alt: '',
                                  title: '',
                                }));
                                commitPictures([...currentPictures, ...added]);
                                showToast(`${validUrls.length} picture(s) uploaded.`);
                              }
                            });
                            e.target.value = '';
                          }}
                        />
                        <span>
                          Drop files here to upload / <span className="underline">Browse</span>
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Tab 2: Videos */}
        {multimediaTab === 'videos' && (() => {
          const videos = formData.videos || [];
          const commitVideos = (
            nextVideos: { id: string; embedUrl: string; displayOrder: number }[]
          ) => {
            setFormData((prev) => ({
              ...prev,
              videos: nextVideos,
            }));
          };

          const handleAddVideo = () => {
            if (!newVideoUrl.trim()) {
              showToast('Please enter an Embed video URL.');
              return;
            }
            const next = [
              ...videos,
              {
                id: `vid-${Date.now()}`,
                embedUrl: newVideoUrl.trim(),
                displayOrder: newVideoOrder || 0,
              },
            ].sort((a, b) => a.displayOrder - b.displayOrder);
            commitVideos(next);
            setNewVideoUrl('');
            setNewVideoOrder(0);
            showToast('Product video added.');
          };

          return (
            <div className="p-4 sm:p-5 space-y-5 text-xs text-slate-700">
              {/* Videos Table */}
              <div className="border border-[#d2d6de] rounded-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#f9f9f9] border-b border-[#d2d6de] text-slate-700 font-semibold">
                        <th className="py-2.5 px-3 border-r border-[#d2d6de] w-[18%]">Preview</th>
                        <th className="py-2.5 px-3 border-r border-[#d2d6de] w-[38%]">
                          Embed video URL
                        </th>
                        <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center w-[16%]">
                          Display order
                        </th>
                        <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center w-[14%]">
                          Edit
                        </th>
                        <th className="py-2.5 px-3 text-center w-[14%]">Delete</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d2d6de]">
                      {videos.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-500 bg-[#f9f9f9]">
                            No data available in table
                          </td>
                        </tr>
                      ) : (
                        videos.slice(0, videoPageSize).map((vid) => {
                          const isEditingVid = editingVideoId === vid.id;
                          return (
                            <tr key={vid.id} className="bg-white hover:bg-slate-50/50">
                              <td className="p-2.5 border-r border-[#d2d6de] align-middle">
                                {/\.(mp4|webm|ogg)(\?|$)/i.test(vid.embedUrl) ? (
                                  <video
                                    src={vid.embedUrl}
                                    controls
                                    className="w-36 h-20 rounded border border-slate-200 bg-black"
                                  />
                                ) : (
                                  <iframe
                                    src={vid.embedUrl}
                                    title="Product video preview"
                                    className="w-36 h-20 rounded border border-slate-200 bg-black"
                                    allowFullScreen
                                  />
                                )}
                              </td>
                              <td className="p-2.5 border-r border-[#d2d6de] align-middle break-all">
                                {isEditingVid ? (
                                  <input
                                    type="text"
                                    value={videoDraft.embedUrl}
                                    onChange={(e) =>
                                      setVideoDraft((d) => ({ ...d, embedUrl: e.target.value }))
                                    }
                                    className="w-full border border-[#d2d6de] focus:border-[#3c8dbc] outline-none rounded px-2 py-1 text-xs"
                                  />
                                ) : (
                                  <span className="text-slate-700">{vid.embedUrl}</span>
                                )}
                              </td>
                              <td className="p-2.5 border-r border-[#d2d6de] text-center align-middle">
                                {isEditingVid ? (
                                  <input
                                    type="number"
                                    value={videoDraft.displayOrder}
                                    onChange={(e) =>
                                      setVideoDraft((d) => ({
                                        ...d,
                                        displayOrder: parseInt(e.target.value, 10) || 0,
                                      }))
                                    }
                                    className="w-20 border border-[#d2d6de] focus:border-[#3c8dbc] outline-none rounded px-2 py-1 text-xs mx-auto"
                                  />
                                ) : (
                                  <span>{vid.displayOrder}</span>
                                )}
                              </td>
                              <td className="p-2.5 border-r border-[#d2d6de] text-center align-middle">
                                {isEditingVid ? (
                                  <div className="flex flex-col items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = videos
                                          .map((v) =>
                                            v.id === vid.id
                                              ? {
                                                  ...v,
                                                  embedUrl: videoDraft.embedUrl.trim(),
                                                  displayOrder: videoDraft.displayOrder,
                                                }
                                              : v
                                          )
                                          .sort((a, b) => a.displayOrder - b.displayOrder);
                                        commitVideos(next);
                                        setEditingVideoId(null);
                                      }}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-800 rounded text-xs cursor-pointer w-20"
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>Update</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingVideoId(null)}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs cursor-pointer w-20"
                                    >
                                      <Ban className="w-3 h-3" />
                                      <span>Cancel</span>
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingVideoId(vid.id);
                                      setVideoDraft({
                                        embedUrl: vid.embedUrl,
                                        displayOrder: vid.displayOrder,
                                      });
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-3 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </td>
                              <td className="p-2.5 text-center align-middle">
                                <button
                                  type="button"
                                  onClick={() =>
                                    commitVideos(videos.filter((v) => v.id !== vid.id))
                                  }
                                  className="inline-flex items-center justify-center gap-1 px-3 py-1 bg-white border border-[#d2d6de] hover:bg-red-50 hover:text-red-600 text-slate-700 rounded text-xs cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Delete</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Videos Table Footer */}
                <div className="px-3 py-2.5 bg-white border-t border-[#d2d6de] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled
                      className="px-2.5 py-1 border border-[#d2d6de] rounded-l bg-white text-slate-400"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled
                      className="px-2.5 py-1 border border-[#d2d6de] rounded-r bg-white text-slate-400"
                    >
                      Next
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span>Show</span>
                    <select
                      value={videoPageSize}
                      onChange={(e) => setVideoPageSize(Number(e.target.value))}
                      className="border border-[#d2d6de] rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value={15}>15</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                    <span>items</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-600">
                      {videos.length === 0 ? 'No records' : `1 - ${videos.length} of ${videos.length} items`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev }))}
                      title="Refresh"
                      className="p-1.5 border border-[#d2d6de] rounded bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Add a new video */}
              <div className="border border-[#d2d6de] rounded-xs bg-white overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#f4f4f4] text-xs font-normal text-slate-800 bg-white">
                  Add a new video
                </div>
                <div className="p-4 sm:p-5 space-y-4">
                  <p className="text-xs italic text-slate-600 leading-relaxed">
                    How to embed a video: Find your video in your library (on any video hosting) and select it to open the video settings page. Select the privacy icon from your &quot;Share&quot; button. Click on &quot;Embed&quot; from the window that opens up. You can copy the{' '}
                    <code className="font-semibold not-italic text-slate-800">src</code> from the embed option and use it.
                  </p>

                  {/* Embed video URL */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Embed video URL</span>
                      <Tooltip text="Paste the embed src URL from YouTube, Vimeo, or your video hosting provider." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="text"
                        value={newVideoUrl}
                        onChange={(e) => setNewVideoUrl(e.target.value)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] outline-none bg-white"
                      />
                    </div>
                  </div>

                  {/* Display order */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Display order</span>
                      <Tooltip text="Set the display order for this product video." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="number"
                        value={newVideoOrder}
                        onChange={(e) => setNewVideoOrder(parseInt(e.target.value, 10) || 0)}
                        className="w-full text-xs px-2.5 py-2 rounded border border-[#d2d6de] focus:border-[#3c8dbc] outline-none bg-white"
                      />
                    </div>
                  </div>

                  {/* Add product video button */}
                  <div className="grid grid-cols-1 sm:grid-cols-12">
                    <div className="sm:col-start-4 sm:col-span-9">
                      <button
                        type="button"
                        onClick={handleAddVideo}
                        className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-4 py-2 rounded shadow-2xs transition cursor-pointer"
                      >
                        Add product video
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* PRODUCT ATTRIBUTES CARD */}
      <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs overflow-hidden">
        <div
          onClick={() => setAttrCollapsed(!attrCollapsed)}
          className="px-4 py-2.5 border-b border-[#f4f4f4] flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
        >
          <h3 className="font-normal text-slate-800 text-sm flex items-center gap-2">
            <Paperclip className="w-4 h-4 text-slate-700" />
            <span>Product attributes</span>
          </h3>
          <button type="button" className="p-1 text-slate-500 hover:text-slate-700 cursor-pointer">
            {attrCollapsed ? <Plus className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          </button>
        </div>

        {!attrCollapsed && (
          <div className="p-4 sm:p-5 space-y-4 text-xs text-slate-700">
            <p className="text-xs text-slate-600 leading-relaxed">
              Product attributes are quantifiable or descriptive aspects of a product (such as, color). For example, if you were to create an attribute for color, with the values of blue, green, yellow, and so on, you may want to apply this attribute to shirts, which you sell in various colors (you can adjust a price or weight for any of existing attribute values). You can add attribute for your product using existing list of attributes, or if you need to create a new one go to Catalog &gt; Attributes &gt; Product attributes. Please notice that if you want to manage inventory by product attributes (e.g. 5 green shirts and 3 blue ones), then ensure that &quot;Inventory method&quot; is set to &quot;Track inventory by product attributes&quot;.
            </p>

            {/* Tabs Container */}
            <div className="border border-[#d2d6de] rounded-xs bg-white">
              <div className="px-3 pt-2 border-b border-[#d2d6de] flex items-center gap-1 bg-white">
                <button
                  type="button"
                  onClick={() => setAttrTab('attributes')}
                  className={`px-4 py-2 text-xs transition rounded-t cursor-pointer ${
                    attrTab === 'attributes'
                      ? 'border-t-2 border-t-[#3c8dbc] border-x border-[#d2d6de] bg-white text-slate-800 font-semibold -mb-px border-b border-b-white'
                      : 'text-slate-600 hover:text-slate-800 border-t-2 border-t-transparent'
                  }`}
                >
                  Attributes
                </button>
                <button
                  type="button"
                  onClick={() => setAttrTab('combinations')}
                  className={`px-4 py-2 text-xs transition rounded-t cursor-pointer ${
                    attrTab === 'combinations'
                      ? 'border-t-2 border-t-[#3c8dbc] border-x border-[#d2d6de] bg-white text-slate-800 font-semibold -mb-px border-b border-b-white'
                      : 'text-slate-600 hover:text-slate-800 border-t-2 border-t-transparent'
                  }`}
                >
                  Attribute combinations
                </button>
              </div>

              {/* Tab 1: Attributes */}
              {attrTab === 'attributes' && (() => {
                const attrs = formData.productAttributes || [];
                const totalAttrs = attrs.length;
                const totalPages = Math.max(1, Math.ceil(totalAttrs / attrPageSize));
                const safePage = Math.min(attrPage, totalPages);
                const startIdx = totalAttrs === 0 ? 0 : (safePage - 1) * attrPageSize + 1;
                const endIdx = Math.min(safePage * attrPageSize, totalAttrs);
                const pageRows = attrs.slice((safePage - 1) * attrPageSize, safePage * attrPageSize);

                return (
                  <div className="p-4 space-y-4">
                    <div className="overflow-x-auto border border-[#d2d6de] rounded-xs">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#f9f9f9] border-b border-[#d2d6de] text-slate-700 font-semibold">
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Attribute</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Text prompt</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Is Required</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Control type</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Display order</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Validation rules</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Condition</th>
                            <th className="py-2.5 px-3 text-center">Edit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#d2d6de]">
                          {pageRows.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-5 text-center text-slate-400">
                                No data available in table
                              </td>
                            </tr>
                          ) : (
                            pageRows.map((attr, idx) => {
                              const realIdx = (safePage - 1) * attrPageSize + idx;
                              return (
                                <tr key={attr.id || realIdx} className="bg-white hover:bg-slate-50/60">
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] font-medium text-slate-800">
                                    {attr.attributeName}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] text-slate-600">
                                    {attr.textPrompt}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">
                                    {attr.isRequired ? (
                                      <Check className="w-4 h-4 text-[#2585be] stroke-[2.5] mx-auto" />
                                    ) : (
                                      <X className="w-4 h-4 text-slate-300 mx-auto" />
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] text-slate-700">
                                    {attr.controlType}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center text-slate-700">
                                    {attr.displayOrder}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] text-slate-600">
                                    {attr.validationRules}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-[#d2d6de] text-slate-600">
                                    {attr.condition}
                                  </td>
                                  <td className="py-2 px-3 text-center">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingAttrIdx(realIdx);
                                          setAttrDraft({
                                            id: attr.id,
                                            attributeName: attr.attributeName,
                                            textPrompt: attr.textPrompt,
                                            isRequired: attr.isRequired,
                                            allowFiltering: (attr as any).allowFiltering !== false,
                                            controlType: attr.controlType,
                                            displayOrder: attr.displayOrder,
                                            validationRules: attr.validationRules,
                                            condition: attr.condition,
                                            defaultValue: (attr as any).defaultValue || '',
                                            minLength:
                                              (attr as any).minLength ??
                                              (attr.validationRules as any)?.minLength ??
                                              '',
                                            maxLength:
                                              (attr as any).maxLength ??
                                              (attr.validationRules as any)?.maxLength ??
                                              '',
                                            allowedFileExtensions:
                                              (attr as any).allowedFileExtensions ??
                                              (attr.validationRules as any)?.allowedFileExtensions ??
                                              '',
                                            maxFileSizeKb:
                                              (attr as any).maxFileSizeKb ??
                                              (attr.validationRules as any)?.maxFileSizeKb ??
                                              '',
                                            values: Array.isArray(attr.values) ? [...attr.values] : [],
                                          });
                                          setAttrModalOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs cursor-pointer shadow-2xs"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFormData((prev) => ({
                                            ...prev,
                                            productAttributes: (prev.productAttributes || []).filter(
                                              (_, i) => i !== realIdx
                                            ),
                                          }));
                                        }}
                                        className="inline-flex items-center p-1 bg-white border border-[#d2d6de] hover:bg-red-50 hover:text-red-600 text-slate-500 rounded text-xs cursor-pointer shadow-2xs"
                                        title="Delete attribute"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                      <div className="flex items-center">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setAttrPage((p) => Math.max(1, p - 1))}
                          className="px-2.5 py-1 border border-[#d2d6de] rounded-l bg-white text-slate-500 disabled:opacity-50 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          className="px-2.5 py-1 border-y border-r border-[#2585be] bg-[#2585be] text-white font-medium"
                        >
                          {safePage}
                        </button>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setAttrPage((p) => Math.min(totalPages, p + 1))}
                          className="px-2.5 py-1 border-y border-r border-[#d2d6de] rounded-r bg-white text-slate-500 disabled:opacity-50 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                        >
                          Next
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <span>Show</span>
                        <select
                          value={attrPageSize}
                          onChange={(e) => {
                            setAttrPageSize(Number(e.target.value));
                            setAttrPage(1);
                          }}
                          className="border border-[#d2d6de] rounded px-2 py-1 text-xs bg-white"
                        >
                          <option value={15}>15</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                        <span>items</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span>
                          {totalAttrs === 0 ? 'No records' : `${startIdx}-${endIdx} of ${totalAttrs} items`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev }))}
                          title="Refresh"
                          className="p-1.5 border border-[#d2d6de] rounded bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Add a new attribute button */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const defaultName = availableAttrNames[0] || 'Color';
                          setEditingAttrIdx(null);
                          setAttrDraft({
                            attributeName: defaultName,
                            textPrompt: '',
                            isRequired: false,
                            allowFiltering: true,
                            controlType: 'Drop-down list',
                            displayOrder: 0,
                            validationRules: '',
                            condition: '',
                            values: buildDefaultValuesForAttribute(defaultName),
                          });
                          setAttrModalOpen(true);
                        }}
                        className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-2 rounded inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add a new attribute</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Tab 2: Attribute combinations */}
              {attrTab === 'combinations' && (() => {
                const combos = formData.attributeCombinations || [];
                return (
                  <div className="p-4 space-y-4">
                    <div className="overflow-x-auto border border-[#d2d6de] rounded-xs">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#f9f9f9] border-b border-[#d2d6de] text-slate-700 font-semibold">
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Attributes</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Stock quantity</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Allow out of stock</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">SKU</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de]">Overridden price</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Picture</th>
                            <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Edit</th>
                            <th className="py-2.5 px-3 text-center">Delete</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#d2d6de]">
                          {combos.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-5 text-center text-slate-400">
                                No data available in table
                              </td>
                            </tr>
                          ) : (
                            combos.map((c) => (
                              <tr key={c.id} className="bg-white hover:bg-slate-50/60">
                                <td className="py-2.5 px-3 border-r border-[#d2d6de] font-medium text-slate-800">
                                  {c.attributes}
                                </td>
                                <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">
                                  {c.stockQuantity}
                                </td>
                                <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">
                                  {c.allowOutOfStock ? (
                                    <Check className="w-4 h-4 text-[#2585be] mx-auto" />
                                  ) : (
                                    <X className="w-4 h-4 text-slate-300 mx-auto" />
                                  )}
                                </td>
                                <td className="py-2.5 px-3 border-r border-[#d2d6de]">{c.sku || '-'}</td>
                                <td className="py-2.5 px-3 border-r border-[#d2d6de]">
                                  {c.overriddenPrice || '-'}
                                </td>
                                <td className="py-2 px-3 border-r border-[#d2d6de] text-center">
                                  {c.pictures && c.pictures[0] ? (
                                    <img
                                      src={c.pictures[0]}
                                      alt={c.attributes}
                                      className="w-12 h-12 object-contain mx-auto border border-slate-200 rounded bg-white p-0.5"
                                    />
                                  ) : (
                                    <span className="text-slate-300">-</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 border-r border-[#d2d6de] text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingComboId(c.id);
                                      setComboDraft({
                                        attributes: c.attributes || '',
                                        selectedValues: c.selectedValues ? { ...c.selectedValues } : {},
                                        stockQuantity: c.stockQuantity ?? 10000,
                                        minimumStockQty: c.minimumStockQty ?? 0,
                                        allowOutOfStock: Boolean(c.allowOutOfStock),
                                        sku: c.sku || '',
                                        manufacturerPartNumber: c.manufacturerPartNumber || '',
                                        gtin: c.gtin || '',
                                        overriddenPrice: c.overriddenPrice || '',
                                        notifyAdminForQuantityBelow: c.notifyAdminForQuantityBelow ?? 1,
                                        pictures: Array.isArray(c.pictures) ? [...c.pictures] : [],
                                      });
                                      setComboModalOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit</span>
                                  </button>
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        attributeCombinations: (
                                          prev.attributeCombinations || []
                                        ).filter((item) => item.id !== c.id),
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-red-50 hover:text-red-600 text-slate-700 rounded text-xs cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Delete</span>
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingComboId(null);
                          const defaults: Record<string, string> = {};
                          (formData.productAttributes || []).forEach((attr) => {
                            const pre = attr.values?.find((v) => v.isPreSelected);
                            if (pre) defaults[attr.attributeName] = pre.name;
                          });
                          setComboDraft({
                            attributes: '',
                            selectedValues: defaults,
                            stockQuantity: 10000,
                            minimumStockQty: 0,
                            allowOutOfStock: false,
                            sku: '',
                            manufacturerPartNumber: '',
                            gtin: '',
                            overriddenPrice: '',
                            notifyAdminForQuantityBelow: 1,
                            pictures: [],
                          });
                          setComboModalOpen(true);
                        }}
                        className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-2 rounded inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add combination</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const choiceAttrs = (formData.productAttributes || []).filter(
                            (a) => Array.isArray(a.values) && a.values.length > 0
                          );
                          if (choiceAttrs.length === 0) {
                            showToast('Add at least one product attribute with values first.');
                            return;
                          }
                          let cartesian: Array<Array<{ attr: any; val: any }>> = [[]];
                          for (const attr of choiceAttrs) {
                            const next: Array<Array<{ attr: any; val: any }>> = [];
                            for (const prefix of cartesian) {
                              for (const val of attr.values || []) {
                                next.push([...prefix, { attr, val }]);
                              }
                            }
                            cartesian = next;
                          }
                          const existing = formData.attributeCombinations || [];
                          const existingKeys = new Set(existing.map((c) => c.attributes));
                          const added: any[] = [];
                          cartesian.forEach((pairList, idx) => {
                            const label = pairList
                              .map((p) => `${p.attr.attributeName}: ${p.val.name}`)
                              .join(', ');
                            if (existingKeys.has(label)) return;
                            const selectedValues: Record<string, string> = {};
                            const pics: string[] = [];
                            pairList.forEach((p) => {
                              selectedValues[p.attr.attributeName] = p.val.name;
                              if (p.val.picture && !pics.includes(p.val.picture)) pics.push(p.val.picture);
                            });
                            added.push({
                              id: `combo-${Date.now()}-${idx}`,
                              attributes: label,
                              selectedValues,
                              stockQuantity: 10000,
                              minimumStockQty: 0,
                              allowOutOfStock: false,
                              sku: '',
                              manufacturerPartNumber: '',
                              gtin: '',
                              overriddenPrice: '',
                              notifyAdminForQuantityBelow: 1,
                              pictures: pics,
                            });
                          });
                          if (added.length === 0) {
                            showToast('All possible combinations already exist.');
                            return;
                          }
                          handleChange('attributeCombinations', [...existing, ...added]);
                          showToast(`Generated ${added.length} attribute combination(s).`);
                        }}
                        className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-2 rounded inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      >
                        <span>Generate all possible combinations</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const choiceAttrs = (formData.productAttributes || []).filter(
                            (a) => Array.isArray(a.values) && a.values.length > 0
                          );
                          if (choiceAttrs.length === 0) {
                            showToast('Add at least one product attribute with values first.');
                            return;
                          }
                          const init: Record<string, string[]> = {};
                          choiceAttrs.forEach((a) => {
                            init[a.id || a.attributeName] = (a.values || [])
                              .filter((v) => v.isPreSelected)
                              .map((v) => v.id || v.name);
                          });
                          setSeveralComboSelections(init);
                          setSeveralComboModalOpen(true);
                        }}
                        className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-2 rounded inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                      >
                        <span>Generate several combinations</span>
                      </button>
                    </div>

                    {/* Generate several combinations modal */}
                    {severalComboModalOpen && (
                      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                        <div className="bg-white rounded border border-[#d2d6de] shadow-xl w-full max-w-lg overflow-hidden text-xs">
                          <div className="bg-slate-50 border-b border-[#d2d6de] px-4 py-3 flex items-center justify-between">
                            <h3 className="font-semibold text-sm text-slate-800">
                              Generate several combinations
                            </h3>
                            <button
                              type="button"
                              onClick={() => setSeveralComboModalOpen(false)}
                              className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
                            <p className="text-slate-600">
                              Select the attribute values you want to include when generating combinations:
                            </p>
                            {(formData.productAttributes || [])
                              .filter((a) => Array.isArray(a.values) && a.values.length > 0)
                              .map((attr) => {
                                const attrKey = attr.id || attr.attributeName;
                                const selected = severalComboSelections[attrKey] || [];
                                return (
                                  <div key={attrKey} className="space-y-1.5 border-b border-slate-100 pb-3">
                                    <div className="font-semibold text-slate-800">{attr.attributeName}</div>
                                    <div className="flex flex-wrap gap-2">
                                      {(attr.values || []).map((val) => {
                                        const valKey = val.id || val.name;
                                        const checked = selected.includes(valKey);
                                        return (
                                          <label
                                            key={valKey}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border cursor-pointer ${
                                              checked
                                                ? 'bg-blue-50 border-[#2585be] text-slate-900 font-semibold'
                                                : 'bg-white border-slate-200 text-slate-700'
                                            }`}
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={(e) => {
                                                setSeveralComboSelections((prev) => {
                                                  const curr = prev[attrKey] || [];
                                                  const next = e.target.checked
                                                    ? [...curr, valKey]
                                                    : curr.filter((x) => x !== valKey);
                                                  return { ...prev, [attrKey]: next };
                                                });
                                              }}
                                              className="h-3.5 w-3.5 text-[#2585be]"
                                            />
                                            <span>{val.name}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                          <div className="bg-slate-50 border-t border-[#d2d6de] px-4 py-3 flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setSeveralComboModalOpen(false)}
                              className="px-3 py-1.5 rounded border border-[#d2d6de] bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const choiceAttrs = (formData.productAttributes || []).filter(
                                  (a) => Array.isArray(a.values) && a.values.length > 0
                                );
                                let cartesian: Array<Array<{ attr: any; val: any }>> = [[]];
                                for (const attr of choiceAttrs) {
                                  const attrKey = attr.id || attr.attributeName;
                                  const wanted = severalComboSelections[attrKey] || [];
                                  const pool = (attr.values || []).filter((v) =>
                                    wanted.includes(v.id || v.name)
                                  );
                                  if (pool.length === 0) continue;
                                  const next: Array<Array<{ attr: any; val: any }>> = [];
                                  for (const prefix of cartesian) {
                                    for (const val of pool) {
                                      next.push([...prefix, { attr, val }]);
                                    }
                                  }
                                  cartesian = next;
                                }
                                if (cartesian.length === 1 && cartesian[0].length === 0) {
                                  showToast('Select at least one value to generate combinations.');
                                  return;
                                }
                                const existing = formData.attributeCombinations || [];
                                const existingKeys = new Set(existing.map((c) => c.attributes));
                                const added: any[] = [];
                                cartesian.forEach((pairList, idx) => {
                                  const label = pairList
                                    .map((p) => `${p.attr.attributeName}: ${p.val.name}`)
                                    .join(', ');
                                  if (existingKeys.has(label)) return;
                                  const selectedValues: Record<string, string> = {};
                                  const pics: string[] = [];
                                  pairList.forEach((p) => {
                                    selectedValues[p.attr.attributeName] = p.val.name;
                                    if (p.val.picture && !pics.includes(p.val.picture))
                                      pics.push(p.val.picture);
                                  });
                                  added.push({
                                    id: `combo-${Date.now()}-${idx}`,
                                    attributes: label,
                                    selectedValues,
                                    stockQuantity: 10000,
                                    minimumStockQty: 0,
                                    allowOutOfStock: false,
                                    sku: '',
                                    manufacturerPartNumber: '',
                                    gtin: '',
                                    overriddenPrice: '',
                                    notifyAdminForQuantityBelow: 1,
                                    pictures: pics,
                                  });
                                });
                                if (added.length > 0) {
                                  handleChange('attributeCombinations', [...existing, ...added]);
                                }
                                setSeveralComboModalOpen(false);
                                showToast(
                                  added.length > 0
                                    ? `Generated ${added.length} attribute combination(s).`
                                    : 'Selected combinations already exist.'
                                );
                              }}
                              className="px-3.5 py-1.5 rounded bg-[#2585be] hover:bg-[#1f72a3] text-white font-semibold cursor-pointer"
                            >
                              Generate
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Display only uploaded images of attribute combination */}
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 pt-1">
              <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700 text-right">
                <span>Display only uploaded images of attribute combination</span>
                <Tooltip text="Check to display only images specifically assigned to the selected attribute combination." />
              </div>
              <div className="sm:col-span-9 flex items-center">
                <input
                  type="checkbox"
                  checked={Boolean(formData.displayOnlyAttributeImages)}
                  onChange={(e) =>
                    handleChange('displayOnlyAttributeImages', e.target.checked)
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] focus:ring-[#3c8dbc]"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SPECIFICATION ATTRIBUTES CARD */}
      <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs overflow-hidden">
        <div
          onClick={() => setSpecAttrCollapsed(!specAttrCollapsed)}
          className="px-4 py-2.5 border-b border-[#f4f4f4] flex items-center justify-between cursor-pointer select-none bg-white hover:bg-slate-50/50 transition"
        >
          <h3 className="font-normal text-slate-800 text-sm flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-700" />
            <span>Specification attributes</span>
          </h3>
          <button type="button" className="p-1 text-slate-500 hover:text-slate-700 cursor-pointer">
            {specAttrCollapsed ? <Plus className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          </button>
        </div>

        {!specAttrCollapsed && (() => {
          const specs = formData.specificationAttributes || [];
          const totalSpecs = specs.length;
          const totalPages = Math.max(1, Math.ceil(totalSpecs / specAttrPageSize));
          const safePage = Math.min(specAttrPage, totalPages);
          const startIdx = totalSpecs === 0 ? 0 : (safePage - 1) * specAttrPageSize + 1;
          const endIdx = Math.min(safePage * specAttrPageSize, totalSpecs);
          const pageRows = specs.slice((safePage - 1) * specAttrPageSize, safePage * specAttrPageSize);

          return (
            <div className="p-4 sm:p-5 space-y-4 text-xs text-slate-700">
              <p className="text-xs text-slate-600 leading-relaxed">
                Specification attributes are product features i.e, screen size, number of USB-ports, visible on product details page. Specification attributes can be used for filtering products on the category details page. Unlike product attributes, specification attributes are used for information purposes only. You can add attribute for your product using existing list of attributes, or if you need to create a new one go to Catalog &gt; Attributes &gt; Specification attributes.
              </p>

              <div className="overflow-x-auto border border-[#d2d6de] rounded-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f9f9f9] border-b border-[#d2d6de] text-slate-700 font-semibold">
                      <th className="py-2.5 px-3 border-r border-[#d2d6de]">Attribute type</th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de]">Attribute</th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de]">Value</th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Allow filtering</th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Show on product page</th>
                      <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Display order</th>
                      <th className="py-2.5 px-3 text-center">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d2d6de]">
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-5 text-center text-slate-400">
                          No data available in table
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((spec, idx) => {
                        const realIdx = (safePage - 1) * specAttrPageSize + idx;
                        return (
                          <tr key={spec.id || realIdx} className="bg-white hover:bg-slate-50/60">
                            <td className="py-2.5 px-3 border-r border-[#d2d6de] text-slate-700">
                              {spec.attributeType}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#d2d6de] font-medium text-slate-800">
                              {spec.attributeName}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#d2d6de] text-slate-700">
                              {spec.value}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">
                              {spec.allowFiltering ? (
                                <Check className="w-4 h-4 text-[#2585be] stroke-[2.5] mx-auto" />
                              ) : (
                                <X className="w-4 h-4 text-[#dd4b39] stroke-[2.5] mx-auto" />
                              )}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">
                              {spec.showOnProductPage ? (
                                <Check className="w-4 h-4 text-[#2585be] stroke-[2.5] mx-auto" />
                              ) : (
                                <X className="w-4 h-4 text-[#dd4b39] stroke-[2.5] mx-auto" />
                              )}
                            </td>
                            <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center text-slate-700">
                              {spec.displayOrder}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSpecAttrIdx(realIdx);
                                    setSpecAttrDraft({
                                      attributeType: spec.attributeType,
                                      attributeName: spec.attributeName,
                                      value: spec.value,
                                      allowFiltering: spec.allowFiltering,
                                      showOnProductPage: spec.showOnProductPage,
                                      displayOrder: spec.displayOrder,
                                    });
                                    setSpecAttrModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs cursor-pointer shadow-2xs"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormData((prev) => ({
                                      ...prev,
                                      specificationAttributes: (
                                        prev.specificationAttributes || []
                                      ).filter((_, i) => i !== realIdx),
                                    }))
                                  }
                                  className="inline-flex items-center p-1 bg-white border border-[#d2d6de] hover:bg-red-50 hover:text-red-600 text-slate-500 rounded text-xs cursor-pointer shadow-2xs"
                                  title="Delete specification attribute"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setSpecAttrPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 border border-[#d2d6de] rounded-l bg-white text-slate-500 disabled:opacity-50 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="px-2.5 py-1 border-y border-r border-[#2585be] bg-[#2585be] text-white font-medium"
                  >
                    {safePage}
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setSpecAttrPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 border-y border-r border-[#d2d6de] rounded-r bg-white text-slate-500 disabled:opacity-50 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
                  >
                    Next
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span>Show</span>
                  <select
                    value={specAttrPageSize}
                    onChange={(e) => {
                      setSpecAttrPageSize(Number(e.target.value));
                      setSpecAttrPage(1);
                    }}
                    className="border border-[#d2d6de] rounded px-2 py-1 text-xs bg-white"
                  >
                    <option value={15}>15</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                  <span>items</span>
                </div>

                <div className="flex items-center gap-3">
                  <span>
                    {totalSpecs === 0 ? 'No records' : `${startIdx}-${endIdx} of ${totalSpecs} items`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev }))}
                    title="Refresh"
                    className="p-1.5 border border-[#d2d6de] rounded bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Add attribute button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSpecAttrIdx(null);
                    const firstAttr = availableSpecAttrNames[0] || 'Fabric';
                    const firstOpts = availableSpecAttrMap[firstAttr] || [];
                    setSpecAttrDraft({
                      attributeType: 'Option',
                      attributeName: firstAttr,
                      value: firstOpts[0] || '',
                      allowFiltering: false,
                      showOnProductPage: true,
                      displayOrder: 0,
                    });
                    setSpecAttrModalOpen(true);
                  }}
                  className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-2 rounded inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add attribute</span>
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Full-Page View: Add a new product specification attribute / Edit */}
      {specAttrModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#ecf0f5] overflow-y-auto p-4 sm:p-6">
          <div className="max-w-7xl mx-auto space-y-4 pb-12 text-xs">
            {/* Top Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-normal text-slate-800">
                  {editingSpecAttrIdx !== null
                    ? 'Edit product specification attribute'
                    : 'Add a new product specification attribute'}
                </h2>
                <button
                  type="button"
                  onClick={() => setSpecAttrModalOpen(false)}
                  className="text-[#3c8dbc] hover:underline flex items-center gap-1 text-xs font-semibold cursor-pointer"
                >
                  <span className="w-4 h-4 rounded-full bg-[#3c8dbc] text-white inline-flex items-center justify-center text-[10px]">
                    ←
                  </span>
                  <span>back to product details</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!specAttrDraft.attributeName.trim() || !specAttrDraft.value.trim()) {
                      showToast('Please enter Attribute and Value.');
                      return;
                    }
                    const current = formData.specificationAttributes || [];
                    if (editingSpecAttrIdx !== null) {
                      const next = current.map((item, idx) =>
                        idx === editingSpecAttrIdx ? { ...item, ...specAttrDraft } : item
                      );
                      handleChange('specificationAttributes', next);
                    } else {
                      const next = [
                        ...current,
                        { id: `spec-${Date.now()}`, ...specAttrDraft },
                      ];
                      handleChange('specificationAttributes', next);
                    }
                    setSpecAttrModalOpen(false);
                    showToast('Specification attribute saved.');
                  }}
                  className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!specAttrDraft.attributeName.trim() || !specAttrDraft.value.trim()) {
                      showToast('Please enter Attribute and Value.');
                      return;
                    }
                    const current = formData.specificationAttributes || [];
                    if (editingSpecAttrIdx !== null) {
                      const next = current.map((item, idx) =>
                        idx === editingSpecAttrIdx ? { ...item, ...specAttrDraft } : item
                      );
                      handleChange('specificationAttributes', next);
                    } else {
                      const next = [
                        ...current,
                        { id: `spec-${Date.now()}`, ...specAttrDraft },
                      ];
                      handleChange('specificationAttributes', next);
                      setEditingSpecAttrIdx(next.length - 1);
                    }
                    showToast('Specification attribute saved. Continue editing.');
                  }}
                  className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save and Continue Edit</span>
                </button>

                {editingSpecAttrIdx !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = (formData.specificationAttributes || []).filter(
                        (_, i) => i !== editingSpecAttrIdx
                      );
                      handleChange('specificationAttributes', next);
                      setSpecAttrModalOpen(false);
                      showToast('Specification attribute deleted.');
                    }}
                    className="bg-[#dd4b39] hover:bg-[#c9302c] text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>

            {/* Main Card */}
            <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs p-5 sm:p-6 space-y-4">
              {/* Attribute type */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Attribute type</span>
                  <Tooltip text="Choose Option to pick a predefined attribute option, or Custom text / Custom HTML text / Hyperlink." />
                </div>
                <div className="sm:col-span-9">
                  <select
                    value={specAttrDraft.attributeType}
                    onChange={(e) =>
                      setSpecAttrDraft({ ...specAttrDraft, attributeType: e.target.value })
                    }
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  >
                    <option value="Option">Option</option>
                    <option value="Custom text">Custom text</option>
                    <option value="Custom HTML text">Custom HTML text</option>
                    <option value="Hyperlink">Hyperlink</option>
                  </select>
                </div>
              </div>

              {/* Attribute */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Attribute</span>
                  <Tooltip text="Select the specification attribute." />
                </div>
                <div className="sm:col-span-9">
                  <select
                    value={specAttrDraft.attributeName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      const opts = availableSpecAttrMap[nextName] || [];
                      setSpecAttrDraft({
                        ...specAttrDraft,
                        attributeName: nextName,
                        value:
                          specAttrDraft.attributeType === 'Option' && opts.length > 0
                            ? opts[0]
                            : specAttrDraft.value,
                      });
                    }}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  >
                    {Array.from(
                      new Set([...availableSpecAttrNames, specAttrDraft.attributeName].filter(Boolean))
                    ).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Attribute option (when Option) or Value (when Custom text / HTML / Hyperlink) */}
              {specAttrDraft.attributeType === 'Option' ? (
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                    <span>Attribute option</span>
                    <Tooltip text="Select an option for this specification attribute, or enter a custom value." />
                  </div>
                  <div className="sm:col-span-9 space-y-1.5">
                    <select
                      value={
                        (availableSpecAttrMap[specAttrDraft.attributeName] || []).includes(
                          specAttrDraft.value
                        )
                          ? specAttrDraft.value
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setSpecAttrDraft({ ...specAttrDraft, value: e.target.value });
                        } else {
                          setSpecAttrDraft({ ...specAttrDraft, value: '' });
                        }
                      }}
                      className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                    >
                      {(availableSpecAttrMap[specAttrDraft.attributeName] || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      <option value="__custom__">-- Custom value --</option>
                    </select>
                    {!(availableSpecAttrMap[specAttrDraft.attributeName] || []).includes(
                      specAttrDraft.value
                    ) && (
                      <input
                        type="text"
                        value={specAttrDraft.value}
                        onChange={(e) =>
                          setSpecAttrDraft({ ...specAttrDraft, value: e.target.value })
                        }
                        placeholder="Enter option value..."
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                    <span>Value</span>
                    <Tooltip text="Enter the custom text, HTML, or URL value." />
                  </div>
                  <div className="sm:col-span-9">
                    <input
                      type="text"
                      value={specAttrDraft.value}
                      onChange={(e) =>
                        setSpecAttrDraft({ ...specAttrDraft, value: e.target.value })
                      }
                      placeholder={
                        specAttrDraft.attributeType === 'Hyperlink'
                          ? 'https://example.com'
                          : 'Enter value...'
                      }
                      className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Allow filtering */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Allow filtering</span>
                  <Tooltip text="Check to allow customers to filter products by this specification attribute on category pages." />
                </div>
                <div className="sm:col-span-9 flex items-center">
                  <input
                    type="checkbox"
                    checked={specAttrDraft.allowFiltering}
                    onChange={(e) =>
                      setSpecAttrDraft({ ...specAttrDraft, allowFiltering: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                  />
                </div>
              </div>

              {/* Show on product page */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Show on product page</span>
                  <Tooltip text="Check to display this specification attribute on the public product details page." />
                </div>
                <div className="sm:col-span-9 flex items-center">
                  <input
                    type="checkbox"
                    checked={specAttrDraft.showOnProductPage}
                    onChange={(e) =>
                      setSpecAttrDraft({ ...specAttrDraft, showOnProductPage: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                  />
                </div>
              </div>

              {/* Display order */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Display order</span>
                  <Tooltip text="Display order of this specification attribute." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="number"
                    value={specAttrDraft.displayOrder}
                    onChange={(e) =>
                      setSpecAttrDraft({
                        ...specAttrDraft,
                        displayOrder: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-Page View: Add a new attribute / Edit product attribute */}
      {attrModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#ecf0f5] overflow-y-auto p-4 sm:p-6">
          <div className="max-w-7xl mx-auto space-y-4 pb-12">
            {/* Top Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-normal text-slate-800">
                  {editingAttrIdx !== null ? 'Edit product attribute' : 'Add a new attribute'}
                </h2>
                <button
                  type="button"
                  onClick={() => setAttrModalOpen(false)}
                  className="text-[#3c8dbc] hover:underline flex items-center gap-1 text-xs font-semibold cursor-pointer"
                >
                  <span className="w-4 h-4 rounded-full bg-[#3c8dbc] text-white inline-flex items-center justify-center text-[10px]">
                    ←
                  </span>
                  <span>back to product details</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const current = formData.productAttributes || [];
                    if (editingAttrIdx !== null) {
                      const next = current.map((item, idx) =>
                        idx === editingAttrIdx ? { ...item, ...attrDraft } : item
                      );
                      handleChange('productAttributes', next);
                    } else {
                      const newId = `pattr-${Date.now()}`;
                      const next = [...current, { ...attrDraft, id: newId }];
                      handleChange('productAttributes', next);
                    }
                    setAttrModalOpen(false);
                    showToast('Product attribute saved.');
                  }}
                  className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const current = formData.productAttributes || [];
                    if (editingAttrIdx !== null) {
                      const next = current.map((item, idx) =>
                        idx === editingAttrIdx ? { ...item, ...attrDraft } : item
                      );
                      handleChange('productAttributes', next);
                    } else {
                      const newId = `pattr-${Date.now()}`;
                      const next = [...current, { ...attrDraft, id: newId }];
                      handleChange('productAttributes', next);
                      setEditingAttrIdx(next.length - 1);
                      setAttrDraft((d) => ({ ...d, id: newId }));
                    }
                    showToast('Product attribute saved. Continue editing.');
                  }}
                  className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save and Continue Edit</span>
                </button>

                {editingAttrIdx !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = (formData.productAttributes || []).filter(
                        (_, i) => i !== editingAttrIdx
                      );
                      handleChange('productAttributes', next);
                      setAttrModalOpen(false);
                      showToast('Product attribute deleted.');
                    }}
                    className="bg-[#dd4b39] hover:bg-[#c9302c] text-white text-xs font-semibold px-3.5 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>

            {/* Info Card */}
            <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs overflow-hidden">
              <div
                onClick={() => setAttrInfoCollapsed(!attrInfoCollapsed)}
                className="px-4 py-2.5 border-b border-[#f4f4f4] flex items-center justify-between cursor-pointer select-none bg-white"
              >
                <h3 className="text-sm font-normal text-slate-800 flex items-center gap-2">
                  <Info className="w-4 h-4 text-slate-700" />
                  <span>Info</span>
                </h3>
                <button type="button" className="text-slate-500">
                  {attrInfoCollapsed ? <Plus className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
              </div>

              {!attrInfoCollapsed && (
                <div className="p-5 space-y-4 text-xs text-slate-700">
                  {/* Attribute */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Attribute</span>
                      <Tooltip text="Select the product attribute." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={attrDraft.attributeName}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          const matchedDef = adminAttrDefs.find(
                            (a: any) => String(a.name || '').toLowerCase() === nextName.toLowerCase()
                          );
                          const hasPredefined =
                            matchedDef &&
                            Array.isArray(matchedDef.predefinedValues) &&
                            matchedDef.predefinedValues.length > 0;
                          setAttrDraft((prev) => ({
                            ...prev,
                            attributeName: nextName,
                            values:
                              prev.values.length === 0 && hasPredefined
                                ? matchedDef.predefinedValues.map((pv: any, idx: number) => ({
                                    id: pv.id || `val-${Date.now()}-${idx}`,
                                    attributeValueType: 'Simple',
                                    name: pv.name,
                                    associatedProduct: '',
                                    rgbColor: pv.rgbColor || '#000000',
                                    priceAdjustment: Number(pv.priceAdjustment || 0),
                                    priceAdjustmentUsePercentage: Boolean(pv.priceAdjustmentUsePercentage),
                                    weightAdjustment: Number(pv.weightAdjustment || 0),
                                    cost: Number(pv.cost ?? 0),
                                    isPreSelected: Boolean(pv.isPreSelected),
                                    picture: pv.picture || '',
                                    pictures: pv.picture ? [pv.picture] : [],
                                    displayOrder: Number(pv.displayOrder ?? idx),
                                  }))
                                : prev.values,
                          }));
                        }}
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      >
                        {availableAttrNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Text prompt */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Text prompt</span>
                      <Tooltip text="Optional prompt text displayed to the customer." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="text"
                        value={attrDraft.textPrompt}
                        onChange={(e) => setAttrDraft({ ...attrDraft, textPrompt: e.target.value })}
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Is Required */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Is Required</span>
                      <Tooltip text="Check if selecting this attribute is required before adding to cart." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={attrDraft.isRequired}
                        onChange={(e) => setAttrDraft({ ...attrDraft, isRequired: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc]"
                      />
                    </div>
                  </div>

                  {/* Control type */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Control type</span>
                      <Tooltip text="Choose how customers select this attribute on the storefront." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={attrDraft.controlType}
                        onChange={(e) => {
                          const nextType = e.target.value;
                          const isChoiceControl = [
                            'Drop-down list',
                            'Radio button list',
                            'Checkboxes',
                            'Color squares',
                            'Image squares',
                            'Read-only checkboxes',
                          ].includes(nextType);
                          setAttrDraft((prev) => ({
                            ...prev,
                            controlType: nextType,
                            values:
                              isChoiceControl && prev.values.length === 0
                                ? buildDefaultValuesForAttribute(prev.attributeName)
                                : prev.values,
                          }));
                        }}
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      >
                        <option value="Drop-down list">Drop-down list</option>
                        <option value="Radio button list">Radio button list</option>
                        <option value="Checkboxes">Checkboxes</option>
                        <option value="Text box">Text box</option>
                        <option value="Multiline textbox">Multiline textbox</option>
                        <option value="Date picker">Date picker</option>
                        <option value="File upload">File upload</option>
                        <option value="Color squares">Color squares</option>
                        <option value="Image squares">Image squares</option>
                        <option value="Read-only checkboxes">Read-only checkboxes</option>
                      </select>
                    </div>
                  </div>

                  {/* Default value (Text box & Multiline textbox) */}
                  {(attrDraft.controlType === 'Text box' || attrDraft.controlType === 'Multiline textbox') && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                        <span>Default value</span>
                        <Tooltip text="Optional default text pre-filled for the customer." />
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          value={attrDraft.defaultValue || ''}
                          onChange={(e) => setAttrDraft({ ...attrDraft, defaultValue: e.target.value })}
                          className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Display order */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Display order</span>
                      <Tooltip text="Display order of this attribute." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="number"
                        value={attrDraft.displayOrder}
                        onChange={(e) =>
                          setAttrDraft({ ...attrDraft, displayOrder: parseInt(e.target.value, 10) || 0 })
                        }
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Allow filtering */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Allow filtering</span>
                      <Tooltip text="Check to allow customers to filter products by this attribute on the storefront." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={attrDraft.allowFiltering !== false}
                        onChange={(e) =>
                          setAttrDraft({ ...attrDraft, allowFiltering: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Minimum length & Maximum length (Text box & Multiline textbox) */}
                  {(attrDraft.controlType === 'Text box' || attrDraft.controlType === 'Multiline textbox') && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                        <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                          <span>Minimum length</span>
                          <Tooltip text="Minimum number of characters required." />
                        </div>
                        <div className="sm:col-span-9">
                          <input
                            type="number"
                            min={0}
                            value={attrDraft.minLength || ''}
                            onChange={(e) => {
                              const minLength = e.target.value;
                              setAttrDraft((prev) => ({
                                ...prev,
                                minLength,
                                validationRules: {
                                  ...(typeof prev.validationRules === 'object' && prev.validationRules ? prev.validationRules : {}),
                                  minLength: minLength ? Number(minLength) : undefined,
                                },
                              }));
                            }}
                            className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                        <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                          <span>Maximum length</span>
                          <Tooltip text="Maximum number of characters allowed." />
                        </div>
                        <div className="sm:col-span-9">
                          <input
                            type="number"
                            min={0}
                            value={attrDraft.maxLength || ''}
                            onChange={(e) => {
                              const maxLength = e.target.value;
                              setAttrDraft((prev) => ({
                                ...prev,
                                maxLength,
                                validationRules: {
                                  ...(typeof prev.validationRules === 'object' && prev.validationRules ? prev.validationRules : {}),
                                  maxLength: maxLength ? Number(maxLength) : undefined,
                                },
                              }));
                            }}
                            className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Allowed file extensions & Maximum file size (KB) (File upload) */}
                  {attrDraft.controlType === 'File upload' && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                        <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                          <span>Allowed file extensions</span>
                          <Tooltip text="Comma-separated list of allowed extensions (e.g. pdf, jpg, png)." />
                        </div>
                        <div className="sm:col-span-9">
                          <input
                            type="text"
                            placeholder="e.g. jpg, png, pdf"
                            value={attrDraft.allowedFileExtensions || ''}
                            onChange={(e) => {
                              const allowedFileExtensions = e.target.value;
                              setAttrDraft((prev) => ({
                                ...prev,
                                allowedFileExtensions,
                                validationRules: {
                                  ...(typeof prev.validationRules === 'object' && prev.validationRules ? prev.validationRules : {}),
                                  allowedFileExtensions,
                                },
                              }));
                            }}
                            className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                        <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                          <span>Maximum file size (KB)</span>
                          <Tooltip text="Maximum allowed file upload size in kilobytes." />
                        </div>
                        <div className="sm:col-span-9">
                          <input
                            type="number"
                            min={0}
                            value={attrDraft.maxFileSizeKb || ''}
                            onChange={(e) => {
                              const maxFileSizeKb = e.target.value;
                              setAttrDraft((prev) => ({
                                ...prev,
                                maxFileSizeKb,
                                validationRules: {
                                  ...(typeof prev.validationRules === 'object' && prev.validationRules ? prev.validationRules : {}),
                                  maxFileSizeKb: maxFileSizeKb ? Number(maxFileSizeKb) : undefined,
                                },
                              }));
                            }}
                            className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Values Card (only shown for choice-based control types) */}
            {!['Text box', 'Multiline textbox', 'Date picker', 'File upload'].includes(attrDraft.controlType) && (
            <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs overflow-hidden">
              <div
                onClick={() => setAttrValuesCollapsed(!attrValuesCollapsed)}
                className="px-4 py-2.5 border-b border-[#f4f4f4] flex items-center justify-between cursor-pointer select-none bg-white"
              >
                <h3 className="text-sm font-normal text-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-slate-700" />
                  <span>Values</span>
                </h3>
                <button type="button" className="text-slate-500">
                  {attrValuesCollapsed ? <Plus className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
              </div>

              {!attrValuesCollapsed && (
                <div className="p-4 sm:p-5 space-y-4 text-xs text-slate-700">
                  {['Text box', 'Multiline textbox', 'Date picker', 'File upload'].includes(
                    attrDraft.controlType
                  ) ? (
                    <div className="p-4 rounded border border-slate-200 bg-slate-50 text-slate-600 text-xs">
                      <strong>{attrDraft.controlType}</strong> collects input directly from the customer on the product page. Switch <strong>Control type</strong> to <em>Drop-down list</em>, <em>Radio button list</em>, <em>Checkboxes</em>, <em>Color squares</em>, or <em>Image squares</em> to configure selectable values.
                    </div>
                  ) : (
                  <>
                  <div className="overflow-x-auto border border-[#d2d6de] rounded-xs">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#f9f9f9] border-b border-[#d2d6de] text-slate-700 font-semibold">
                          <th className="py-2.5 px-3 border-r border-[#d2d6de]">Attribute value type</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de]">Name</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de]">Associated product</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-right">Price adjustment</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-right">Weight adjustment</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-right">Cost</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Is pre-selected</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Picture</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Display order</th>
                          <th className="py-2.5 px-3 border-r border-[#d2d6de] text-center">Edit</th>
                          <th className="py-2.5 px-3 text-center">Delete</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d2d6de]">
                        {attrDraft.values.length === 0 ? (
                          <tr>
                            <td colSpan={11} className="py-5 text-center text-slate-400">
                              No data available in table
                            </td>
                          </tr>
                        ) : (
                          attrDraft.values.slice(0, valPageSize).map((val, vIdx) => (
                            <tr key={val.id || vIdx} className="bg-white hover:bg-slate-50/50">
                              <td className="py-2.5 px-3 border-r border-[#d2d6de]">{val.attributeValueType}</td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de] font-medium text-slate-800">
                                <div className="flex items-center gap-1.5">
                                  {val.rgbColor && /color/i.test(attrDraft.attributeName || '') && (
                                    <span
                                      className="w-3.5 h-3.5 rounded-xs border border-slate-300 shrink-0"
                                      style={{ backgroundColor: val.rgbColor }}
                                    />
                                  )}
                                  <span>
                                    {val.name}
                                    {val.rgbColor && /color/i.test(attrDraft.attributeName || '')
                                      ? ` - ${val.rgbColor}`
                                      : ''}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de]">{val.associatedProduct}</td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de] text-right">{val.priceAdjustment}</td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de] text-right">{val.weightAdjustment}</td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de] text-right">{val.cost ?? 0}</td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">
                                {val.isPreSelected ? (
                                  <Check className="w-4 h-4 text-[#2585be] stroke-[2.5] mx-auto" />
                                ) : (
                                  <X className="w-4 h-4 text-[#dd4b39] stroke-[2.5] mx-auto" />
                                )}
                              </td>
                              <td className="py-2 px-3 border-r border-[#d2d6de] text-center">
                                {val.picture ? (
                                  <div className="relative w-20 h-20 mx-auto border border-slate-200 rounded bg-white p-0.5 overflow-hidden">
                                    <img
                                      src={val.picture}
                                      alt={val.name}
                                      className="w-full h-full object-contain"
                                    />
                                    {val.rgbColor && /color/i.test(attrDraft.attributeName || '') && (
                                      <span
                                        className="absolute inset-0 pointer-events-none"
                                        style={{
                                          backgroundColor: val.rgbColor,
                                          opacity: 0.22,
                                          mixBlendMode: 'multiply',
                                        }}
                                      />
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-300">-</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 border-r border-[#d2d6de] text-center">{val.displayOrder}</td>
                              <td className="py-2 px-3 border-r border-[#d2d6de] text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingValIdx(vIdx);
                                    setValDraft({
                                      attributeValueType: val.attributeValueType,
                                      name: val.name,
                                      associatedProduct: val.associatedProduct,
                                      rgbColor: val.rgbColor || '#000000',
                                      priceAdjustment: val.priceAdjustment,
                                      priceAdjustmentUsePercentage: Boolean(val.priceAdjustmentUsePercentage),
                                      weightAdjustment: val.weightAdjustment,
                                      cost: val.cost ?? 0,
                                      isPreSelected: val.isPreSelected,
                                      picture: val.picture,
                                      pictures:
                                        Array.isArray(val.pictures) && val.pictures.length > 0
                                          ? [...val.pictures]
                                          : val.picture
                                          ? [val.picture]
                                          : [],
                                      displayOrder: val.displayOrder,
                                    });
                                    setValModalOpen(true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-slate-50 text-slate-700 rounded text-xs cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                              </td>
                              <td className="py-2 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAttrDraft((d) => ({
                                      ...d,
                                      values: d.values.filter((_, idx) => idx !== vIdx),
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#d2d6de] hover:bg-red-50 hover:text-red-600 text-slate-700 rounded text-xs cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Delete</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Values Table Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <div className="flex items-center">
                      <button type="button" disabled className="px-2.5 py-1 border border-[#d2d6de] rounded-l bg-white text-slate-400">
                        Previous
                      </button>
                      <button type="button" className="px-2.5 py-1 border-y border-r border-[#2585be] bg-[#2585be] text-white font-medium">
                        1
                      </button>
                      <button type="button" disabled className="px-2.5 py-1 border-y border-r border-[#d2d6de] rounded-r bg-white text-slate-400">
                        Next
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>Show</span>
                      <select
                        value={valPageSize}
                        onChange={(e) => setValPageSize(Number(e.target.value))}
                        className="border border-[#d2d6de] rounded px-2 py-1 text-xs bg-white"
                      >
                        <option value={15}>15</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                      <span>items</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span>
                        {attrDraft.values.length === 0
                          ? 'No records'
                          : `1-${attrDraft.values.length} of ${attrDraft.values.length} items`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttrDraft((d) => ({ ...d }))}
                        className="p-1.5 border border-[#d2d6de] rounded bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Add a new value button */}
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingValIdx(null);
                        setValDraft({
                          attributeValueType: 'Simple',
                          name: '',
                          associatedProduct: '',
                          rgbColor: '#000000',
                          priceAdjustment: 0,
                          priceAdjustmentUsePercentage: false,
                          weightAdjustment: 0,
                          cost: 0,
                          isPreSelected: false,
                          picture: '',
                          pictures: [],
                          displayOrder: attrDraft.values.length,
                        });
                        setValModalOpen(true);
                      }}
                      className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-3.5 py-2 rounded shadow-2xs cursor-pointer"
                    >
                      Add a new value
                    </button>
                  </div>
                  </>
                  )}
                </div>
              )}
            </div>
            )}
          </div>

          {/* Add / Edit Value Sub-Modal (Full detailed view matching screenshot) */}
          {valModalOpen && (
            <div className="fixed inset-0 z-[60] bg-[#ecf0f5] overflow-y-auto p-4 sm:p-6">
              <div className="max-w-5xl mx-auto space-y-4 pb-10 text-xs">
                {/* Top Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-normal text-slate-800">
                      {editingValIdx !== null ? 'Edit value' : 'Add a new value'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setValModalOpen(false)}
                      className="text-[#3c8dbc] hover:underline flex items-center gap-1 text-xs font-semibold cursor-pointer"
                    >
                      <span className="w-4 h-4 rounded-full bg-[#3c8dbc] text-white inline-flex items-center justify-center text-[10px]">
                        ←
                      </span>
                      <span>back to attribute details</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!valDraft.name.trim()) {
                        showToast('Please enter a Name for the attribute value.');
                        return;
                      }
                      const finalPicture = valDraft.pictures[0] || valDraft.picture || '';
                      const savedVal = {
                        ...valDraft,
                        name: valDraft.name.trim(),
                        picture: finalPicture,
                      };
                      if (editingValIdx !== null) {
                        setAttrDraft((d) => ({
                          ...d,
                          values: d.values.map((item, idx) =>
                            idx === editingValIdx ? { ...item, ...savedVal } : item
                          ),
                        }));
                      } else {
                        setAttrDraft((d) => ({
                          ...d,
                          values: [...d.values, { id: `aval-${Date.now()}`, ...savedVal }],
                        }));
                      }
                      setValModalOpen(false);
                      showToast('Attribute value saved.');
                    }}
                    className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-4 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>

                {/* Main Card */}
                <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs p-5 sm:p-6 space-y-4">
                  {/* Attribute value type */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Attribute value type</span>
                      <Tooltip text="Choose Simple for standard values or Associated to product to link another product." />
                    </div>
                    <div className="sm:col-span-9">
                      <select
                        value={valDraft.attributeValueType}
                        onChange={(e) => setValDraft({ ...valDraft, attributeValueType: e.target.value })}
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      >
                        <option value="Simple">Simple</option>
                        <option value="Associated to product">Associated to product</option>
                      </select>
                    </div>
                  </div>

                  {/* Associated product (when Associated to product) */}
                  {valDraft.attributeValueType === 'Associated to product' && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                        <span>Associated product</span>
                        <Tooltip text="Select or enter the associated product name/SKU." />
                      </div>
                      <div className="sm:col-span-9">
                        <input
                          type="text"
                          value={valDraft.associatedProduct}
                          onChange={(e) => setValDraft({ ...valDraft, associatedProduct: e.target.value })}
                          placeholder="Search or enter associated product..."
                          className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Name */}
                  <div className="border border-[#d2d6de] rounded-xs p-4 bg-[#fdfdfd]">
                    <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                        <span>Name</span>
                        <Tooltip text="Enter the attribute value name (e.g. White - #FFF, Red, 7HP)." />
                      </div>
                      <div className="sm:col-span-9 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={valDraft.name}
                          onChange={(e) => setValDraft({ ...valDraft, name: e.target.value })}
                          className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                        />
                        <span className="text-red-500 font-bold text-sm leading-none">*</span>
                      </div>
                    </div>
                  </div>

                  {/* RGB color */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700 pt-2">
                      <span>RGB color</span>
                      <Tooltip text="Select or enter the RGB hex color code for Color squares display." />
                    </div>
                    <div className="sm:col-span-9 space-y-3">
                      {/* Hex Color Preview Bar */}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={valDraft.rgbColor}
                          onChange={(e) => setValDraft({ ...valDraft, rgbColor: e.target.value })}
                          style={{
                            backgroundColor: /^#[0-9A-Fa-f]{3,6}$/.test(valDraft.rgbColor)
                              ? valDraft.rgbColor
                              : '#000000',
                            color:
                              valDraft.rgbColor.toLowerCase() === '#ffffff' ||
                              valDraft.rgbColor.toLowerCase() === '#fff' ||
                              valDraft.rgbColor.toLowerCase() === '#ffff00'
                                ? '#000000'
                                : '#ffffff',
                          }}
                          className="w-full border border-[#d2d6de] rounded px-3 py-2 text-xs font-mono outline-none"
                        />
                      </div>

                      {/* Interactive Color Spectrum Picker + Quick Swatches */}
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-2 cursor-pointer border border-[#d2d6de] rounded px-3 py-1.5 bg-slate-50 hover:bg-slate-100">
                          <input
                            type="color"
                            value={/^#[0-9A-Fa-f]{6}$/.test(valDraft.rgbColor) ? valDraft.rgbColor : '#000000'}
                            onChange={(e) => setValDraft({ ...valDraft, rgbColor: e.target.value })}
                            className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent"
                          />
                          <span className="text-xs font-medium text-slate-700">Pick Color</span>
                        </label>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            '#000000',
                            '#FFFFFF',
                            '#DC2626',
                            '#16A34A',
                            '#2563EB',
                            '#EAB308',
                            '#F97316',
                            '#9333EA',
                            '#64748B',
                          ].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => setValDraft({ ...valDraft, rgbColor: hex })}
                              title={hex}
                              style={{ backgroundColor: hex }}
                              className={`w-6 h-6 rounded-full border cursor-pointer transition ${
                                valDraft.rgbColor.toUpperCase() === hex
                                  ? 'ring-2 ring-[#3c8dbc] ring-offset-1 border-slate-400 scale-110'
                                  : 'border-slate-300 hover:scale-105'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Price adjustment */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Price adjustment</span>
                      <Tooltip text="Amount added to or subtracted from the base product price when this value is selected." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="number"
                        step="0.01"
                        value={valDraft.priceAdjustment}
                        onChange={(e) =>
                          setValDraft({ ...valDraft, priceAdjustment: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full max-w-xs border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Price adjustment. Use percentage */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700 text-right">
                      <span>Price adjustment. Use percentage</span>
                      <Tooltip text="Check to calculate the price adjustment as a percentage of the product price." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={valDraft.priceAdjustmentUsePercentage}
                        onChange={(e) =>
                          setValDraft({ ...valDraft, priceAdjustmentUsePercentage: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Weight adjustment */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Weight adjustment</span>
                      <Tooltip text="Weight difference added to or subtracted from the product weight." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="number"
                        step="0.01"
                        value={valDraft.weightAdjustment}
                        onChange={(e) =>
                          setValDraft({ ...valDraft, weightAdjustment: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full max-w-xs border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Cost */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Cost</span>
                      <Tooltip text="Attribute value cost (for internal accounting)." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="number"
                        step="0.01"
                        value={valDraft.cost}
                        onChange={(e) =>
                          setValDraft({ ...valDraft, cost: parseFloat(e.target.value) || 0 })
                        }
                        className="w-full max-w-xs border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Is pre-selected */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Is pre-selected</span>
                      <Tooltip text="Check if this attribute value should be selected by default." />
                    </div>
                    <div className="sm:col-span-9 flex items-center">
                      <input
                        type="checkbox"
                        checked={valDraft.isPreSelected}
                        onChange={(e) =>
                          setValDraft({ ...valDraft, isPreSelected: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Display order */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                      <span>Display order</span>
                      <Tooltip text="Display order of this attribute value." />
                    </div>
                    <div className="sm:col-span-9">
                      <input
                        type="number"
                        value={valDraft.displayOrder}
                        onChange={(e) =>
                          setValDraft({ ...valDraft, displayOrder: parseInt(e.target.value, 10) || 0 })
                        }
                        className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                      />
                    </div>
                  </div>

                  {/* Pictures */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2 pt-1">
                    <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700 pt-2">
                      <span>Pictures</span>
                      <Tooltip text="Select product picture(s) associated with this attribute value, or upload a new picture." />
                    </div>
                    <div className="sm:col-span-9 space-y-3">
                      {(() => {
                        const pool = Array.from(
                          new Set([
                            ...(formData.images || []),
                            ...(valDraft.pictures || []),
                            ...(valDraft.picture ? [valDraft.picture] : []),
                            ...(attrDraft.values || []).flatMap((v) => [
                              ...(Array.isArray(v.pictures) ? v.pictures : []),
                              ...(v.picture ? [v.picture] : []),
                            ]),
                          ].filter(Boolean))
                        );

                        if (pool.length === 0) {
                          return (
                            <p className="text-xs text-slate-400 italic pt-1.5">
                              No product pictures uploaded yet. Add pictures below.
                            </p>
                          );
                        }

                        return (
                          <div className="space-y-3">
                            {pool.map((imgUrl, imgIdx) => {
                              const isChecked = valDraft.pictures.includes(imgUrl);
                              return (
                                <label
                                  key={`${imgIdx}-${imgUrl.slice(0, 24)}`}
                                  className="flex items-start gap-2.5 cursor-pointer w-fit group"
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      const nextPics = e.target.checked
                                        ? [...valDraft.pictures, imgUrl]
                                        : valDraft.pictures.filter((u) => u !== imgUrl);
                                      setValDraft({
                                        ...valDraft,
                                        pictures: nextPics,
                                        picture: nextPics[0] || '',
                                      });
                                    }}
                                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                                  />
                                  <img
                                    src={imgUrl}
                                    alt={`Product picture ${imgIdx + 1}`}
                                    className={`w-24 h-24 object-contain border rounded bg-white p-1 transition ${
                                      isChecked
                                        ? 'border-[#3c8dbc] ring-2 ring-[#3c8dbc]/30'
                                        : 'border-slate-200 group-hover:border-slate-300'
                                    }`}
                                  />
                                </label>
                              );
                            })}
                          </div>
                        );
                      })()}

                      <div className="pt-2 border-t border-slate-100">
                        <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                          Upload / add another picture to product &amp; select it:
                        </span>
                        <ImageEditorField
                          value=""
                          onChange={(url) => {
                            if (url) {
                              if (!(formData.images || []).includes(url)) {
                                handleChange('images', [...(formData.images || []), url]);
                              }
                              const nextPics = valDraft.pictures.includes(url)
                                ? valDraft.pictures
                                : [...valDraft.pictures, url];
                              setValDraft({
                                ...valDraft,
                                picture: nextPics[0] || url,
                                pictures: nextPics,
                              });
                            }
                          }}
                          previewHeight="h-20"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full-Page View: Select new combination and enter details below */}
      {comboModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#ecf0f5] overflow-y-auto p-4 sm:p-6">
          <div className="max-w-5xl mx-auto space-y-4 pb-12 text-xs">
            {/* Top Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-normal text-slate-800">
                  {editingComboId ? 'Edit attribute combination' : 'Select new combination and enter details below'}
                </h2>
                <button
                  type="button"
                  onClick={() => setComboModalOpen(false)}
                  className="text-[#3c8dbc] hover:underline flex items-center gap-1 text-xs font-semibold cursor-pointer"
                >
                  <span className="w-4 h-4 rounded-full bg-[#3c8dbc] text-white inline-flex items-center justify-center text-[10px]">
                    ←
                  </span>
                  <span>back to product details</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const attrsList = formData.productAttributes || [];
                  const hasRadioAttrs = attrsList.some((a) => a.values && a.values.length > 0);
                  let formattedAttrs = comboDraft.attributes.trim();

                  if (hasRadioAttrs) {
                    for (const attr of attrsList) {
                      if (attr.isRequired && attr.values && attr.values.length > 0 && !comboDraft.selectedValues[attr.attributeName]) {
                        showToast(`Please select a value for ${attr.attributeName}.`);
                        return;
                      }
                    }
                    const parts = attrsList
                      .map((a) => {
                        const v = comboDraft.selectedValues[a.attributeName];
                        return v ? `${a.attributeName}: ${v}` : '';
                      })
                      .filter(Boolean);
                    if (parts.length > 0) formattedAttrs = parts.join(', ');
                  }

                  if (!formattedAttrs) {
                    showToast('Please select or enter the attribute combination.');
                    return;
                  }

                  const savedCombo = {
                    ...comboDraft,
                    attributes: formattedAttrs,
                  };

                  if (editingComboId) {
                    const next = (formData.attributeCombinations || []).map((item) =>
                      item.id === editingComboId ? { ...item, ...savedCombo } : item
                    );
                    handleChange('attributeCombinations', next);
                  } else {
                    const next = [
                      ...(formData.attributeCombinations || []),
                      { id: `combo-${Date.now()}`, ...savedCombo },
                    ];
                    handleChange('attributeCombinations', next);
                  }
                  setComboModalOpen(false);
                  showToast('Attribute combination saved.');
                }}
                className="bg-[#2585be] hover:bg-[#1f72a3] text-white text-xs font-semibold px-4 py-1.5 rounded flex items-center gap-1.5 shadow-xs cursor-pointer w-fit"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>

            {/* Main Card */}
            <div className="bg-white rounded border border-[#d2d6de] border-t-2 border-t-[#00c0ef] shadow-2xs p-5 sm:p-6 space-y-4">
              {/* Dynamic Attribute Value Dropdowns (live-synced with productAttributes) */}
              {(formData.productAttributes || []).some((a) => a.values && a.values.length > 0) ? (
                (formData.productAttributes || [])
                  .filter((a) => a.values && a.values.length > 0)
                  .map((attr) => (
                    <div key={attr.id || attr.attributeName} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                      <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                        <span>{attr.attributeName}</span>
                        {attr.isRequired && (
                          <span className="text-red-500 font-bold text-sm leading-none">*</span>
                        )}
                      </div>
                      <div className="sm:col-span-9 flex items-center gap-2">
                        <select
                          value={
                            comboDraft.selectedValues[attr.attributeName] ||
                            (() => {
                              const byId = comboDraft.selectedValues[attr.id || ''];
                              const found = (attr.values || []).find((v) => (v.id || v.name) === byId);
                              return found ? found.name : '';
                            })()
                          }
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setComboDraft((d) => ({
                              ...d,
                              selectedValues: {
                                ...d.selectedValues,
                                [attr.attributeName]: nextVal,
                              },
                            }));
                          }}
                          className="w-full max-w-md border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                        >
                          <option value="">-- Select {attr.attributeName} --</option>
                          {(attr.values || []).map((val) => (
                            <option key={val.id || val.name} value={val.name}>
                              {val.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                  <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                    <span>Attributes</span>
                    <Tooltip text="Enter the attribute combination (e.g. Color: White, Size: 7HP)." />
                  </div>
                  <div className="sm:col-span-9 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={comboDraft.attributes}
                      onChange={(e) => setComboDraft({ ...comboDraft, attributes: e.target.value })}
                      placeholder="e.g. Color: White, Color: Black"
                      className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                    />
                    <span className="text-red-500 font-bold text-sm leading-none">*</span>
                  </div>
                </div>
              )}

              {/* Stock quantity */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Stock quantity</span>
                  <Tooltip text="Available stock quantity for this specific attribute combination." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="number"
                    value={comboDraft.stockQuantity}
                    onChange={(e) =>
                      setComboDraft({ ...comboDraft, stockQuantity: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* Minimum stock qty */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Minimum stock qty</span>
                  <Tooltip text="Minimum stock quantity threshold for this combination." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="number"
                    value={comboDraft.minimumStockQty}
                    onChange={(e) =>
                      setComboDraft({ ...comboDraft, minimumStockQty: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* Allow out of stock */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Allow out of stock</span>
                  <Tooltip text="Allow customers to order this combination even when stock reaches zero." />
                </div>
                <div className="sm:col-span-9 flex items-center">
                  <input
                    type="checkbox"
                    checked={comboDraft.allowOutOfStock}
                    onChange={(e) =>
                      setComboDraft({ ...comboDraft, allowOutOfStock: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#3c8dbc] cursor-pointer"
                  />
                </div>
              </div>

              {/* SKU */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>SKU</span>
                  <Tooltip text="Stock Keeping Unit (SKU) for this combination." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={comboDraft.sku}
                    onChange={(e) => setComboDraft({ ...comboDraft, sku: e.target.value })}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* Manufacturer part number */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Manufacturer part number</span>
                  <Tooltip text="Manufacturer part number for this combination." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={comboDraft.manufacturerPartNumber}
                    onChange={(e) =>
                      setComboDraft({ ...comboDraft, manufacturerPartNumber: e.target.value })
                    }
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* GTIN */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>GTIN</span>
                  <Tooltip text="Global Trade Item Number (UPC, EAN, ISBN, JAN) for this combination." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={comboDraft.gtin}
                    onChange={(e) => setComboDraft({ ...comboDraft, gtin: e.target.value })}
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* Overridden price */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Overridden price</span>
                  <Tooltip text="Enter a custom price to override the base product price for this combination." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="text"
                    value={comboDraft.overriddenPrice}
                    onChange={(e) =>
                      setComboDraft({ ...comboDraft, overriddenPrice: e.target.value })
                    }
                    className="w-full max-w-xs border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* Notify admin for quantity below */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700">
                  <span>Notify admin for quantity below</span>
                  <Tooltip text="Send low stock notification when combination quantity drops below this value." />
                </div>
                <div className="sm:col-span-9">
                  <input
                    type="number"
                    value={comboDraft.notifyAdminForQuantityBelow}
                    onChange={(e) =>
                      setComboDraft({
                        ...comboDraft,
                        notifyAdminForQuantityBelow: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full border border-[#d2d6de] rounded px-2.5 py-2 text-xs bg-white focus:border-[#3c8dbc] outline-none"
                  />
                </div>
              </div>

              {/* Pictures */}
              <div className="grid grid-cols-1 sm:grid-cols-12 items-start gap-2 pt-1">
                <div className="sm:col-span-3 flex items-center justify-start sm:justify-end gap-1 font-semibold text-slate-700 pt-2">
                  <span>Pictures</span>
                  <Tooltip text="Select product picture(s) associated with this attribute combination." />
                </div>
                <div className="sm:col-span-9 space-y-2.5">
                  {!formData.images || formData.images.length === 0 ? (
                    <p className="text-xs text-slate-400 italic pt-2">
                      No product pictures uploaded yet.
                    </p>
                  ) : (
                    formData.images.map((imgUrl, imgIdx) => {
                      const isChecked = comboDraft.pictures.includes(imgUrl);
                      return (
                        <label
                          key={`${imgIdx}-${imgUrl.slice(0, 24)}`}
                          className="flex items-start gap-2.5 cursor-pointer w-fit"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const nextPics = e.target.checked
                                ? [...comboDraft.pictures, imgUrl]
                                : comboDraft.pictures.filter((u) => u !== imgUrl);
                              setComboDraft({ ...comboDraft, pictures: nextPics });
                            }}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-[#3c8dbc]"
                          />
                          <img
                            src={imgUrl}
                            alt={`Product picture ${imgIdx + 1}`}
                            className={`w-20 h-20 object-contain border rounded bg-white p-0.5 ${
                              isChecked ? 'border-[#3c8dbc] ring-2 ring-[#3c8dbc]/30' : 'border-slate-200'
                            }`}
                          />
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM SAVE BAR */}
        <div className="bg-white rounded border border-[#d2d6de] shadow-2xs p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-600">
            Ready to apply changes for <strong className="text-slate-900">{formData.name || 'this product'}</strong> ({formData.sku || 'SKU'})
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveAction(false)}
              className="bg-[#2585be] hover:bg-[#1f72a3] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveAction(true)}
              className="bg-[#00a65a] hover:bg-[#008d4c] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save and Continue Edit'}</span>
            </button>
          </div>
        </div>

      {/* QUICK SETTINGS MODAL */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <div className="font-semibold text-sm text-slate-800 flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#00c0ef]" />
                <span>Catalog &amp; Product Settings</span>
              </div>
              <button
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-700">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Default Currency Symbol</span>
                <span className="font-bold text-slate-900">₹ (INR)</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Auto-Generate SKU Pattern</span>
                <span className="font-mono text-slate-900">AGP-[RAND4]</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Enable Multi-Language Tabs</span>
                <span className="text-emerald-700 font-bold">Enabled</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span>Automatic Next.js ISR Cache Revalidation</span>
                <span className="text-emerald-700 font-bold">Active (/shop, /products)</span>
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-1.5 bg-[#2585be] text-white rounded font-semibold text-xs shadow-xs"
                >
                  Close Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scroll-to-top button */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="fixed bottom-6 right-6 w-10 h-10 bg-[#00a65a] hover:bg-[#008d4c] text-white rounded flex items-center justify-center shadow-md transition-all z-40 cursor-pointer"
        title="Scroll to top"
      >
        <ChevronUp className="w-6 h-6 stroke-[2.5]" />
      </button>
    </div>
  );
}
