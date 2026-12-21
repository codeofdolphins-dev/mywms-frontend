import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import IconSettings from '@/components/Icon/IconSettings';
import IconPencil from '@/components/Icon/IconPencil';
import IconTrashLines from '@/components/Icon/IconTrashLines';
import AnimateHeight from 'react-animate-height';
import IconCode from '@/components/Icon/IconCode';
import IconCaretDown from '@/components/Icon/IconCaretDown';
import Tippy from '@tippyjs/react';
import Input from '@/components/inputs/Input';
import { FiPlus } from 'react-icons/fi';
import { confirmation, successAlert } from '@/utils/alerts';
import masterData from '@/Backend/master.backend';
import ItemTable from '../../../components/ItemTable';
import ComponentHeader from '../../../components/ComponentHeader';
import AddModal from '../../../components/Add.modal';
import RawForm from '../../../components/product/Raw.Form';
import { currencyFormatter } from '../../../utils/currencyFormatter';
import BulkUploadModal from '../../../components/product/BulkUploadModal';
import fetchData from '../../../Backend/fetchData.backend';
import StatusToggle from '../../../components/StatusToggle';

const colName_raw = [
    // { key: "id", label: "#" },
    { key: "barcode", label: "Barcode" },
    { key: "photo", label: "Logo", type: "image" },
    { key: "name", label: "Name" },
    { key: "sku", label: "Code / SKU" },
    { key: "measure", label: "Measure" },
    { key: "unit_type", label: "Unit of Masure" },
    { key: "package_type", label: "Package Type" },
    { key: "has_expiry", label: "Has Expiry", render: v => v ? "Yes" : "No" },
    { key: "shelf_life", label: "Shelf Life" },
    { key: "reorder_level", label: "Reorder Level" },
    { key: "up", label: "UP" },
    { key: "aed", label: "AED" },
    // { key: "brand", label: "Brand", type: "nested", nested: (i) => i?.name },
    { key: "productCategories", label: "Categories", type: "array", arrayRender: (item) => item.name },
    { key: "description", label: "Description" },
    { key: "is_active", label: "Status", render: (v, row) => <StatusToggle isActive={v} id={row?.id} path="/product/update" queryKey="productList" fieldName="is_active" asFormData={true} /> }
];
const colName_finished = [
    // { key: "id", label: "ID" },
    { key: "barcode", label: "Barcode" },
    { key: "photo", label: "Logo", type: "image" },
    { key: "name", label: "Name" },
    { key: "sku", label: "SKU Code" },
    { key: "measure", label: "Measure" },
    { key: "unit_type", label: "Unit" },
    { key: "package_type", label: "Package Type" },
    { key: "has_expiry", label: "Has Expiry", render: v => v ? "Yes" : "No" },
    { key: "shelf_life", label: "Shelf Life" },
    { key: "reorder_level", label: "Reorder Level" },
    { key: "mrp", label: "MRP", render: v => 'Rs. ' + currencyFormatter(Number(v)) },
    { key: "up", label: "UP" },
    { key: "aed", label: "AED" },
    // { key: "brand", label: "Brand", type: "nested", nested: (i) => i?.name },
    { key: "productCategories", label: "Categories", type: "array", arrayRender: (item) => item.name },
    { key: "description", label: "Description" },
    { key: "is_active", label: "Status", render: (v, row) => <StatusToggle isActive={v} id={row?.id} path="/product/update" queryKey="productList" fieldName="is_active" asFormData={true} /> }
];

const headerLink = [
    { title: "master", link: "/master" },
    { title: "Products" },
]

const Product = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const tabValue = searchParams.get("tab");


    const [isShow, setIsShow] = useState(false);
    const [activeTab, setActiveTab] = useState(tabValue ? Number(tabValue) : 1);
    const [editRawProduct, setEditRawProduct] = useState(null);

    const [debounceSearch, setDebounceSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const { mutateAsync: deleteData, isPending: deletePending } = masterData.TQDeleteMaster(["productList"]);

    useEffect(() => {
        if (tabValue && Number(tabValue) !== activeTab) setActiveTab(Number(tabValue));
    }, [tabValue]);

    useEffect(() => {
        if (Number(tabValue) !== activeTab) {
            setSearchParams(prev => {
                prev.set("tab", activeTab);
                return prev;
            }, { replace: true });
        }
    }, [activeTab]);


    const params = {
        ...(debounceSearch && { text: debounceSearch }),
        page: currentPage,
        limit: limit,
        type: activeTab === 1 ? "finished" : "raw"
    };
    const { data: productList, isLoading } = fetchData.TQProductList(params);

    useEffect(() => {
        setCurrentPage(1);
    }, [debounceSearch]);


    function handleEdit(id) {
        navigate(`edit-product/${id}`);
        return;
        if (activeTab === 1)
            navigate(`edit-product/${id}`);
        else {
            const item = productList?.data?.find(item => item.id === id);
            setIsShow(true);
            setEditRawProduct(item);
        }
    };

    async function handleDelete(id) {
        try {
            const isConfirm = await confirmation();

            if (isConfirm) {
                const res = await deleteData({ path: `/product/delete/${id}` });
                if (res?.success) successAlert();
            }
        } catch (error) {
            console.log(error)
        }
    };

    return (
        <div>
            {/* Header Section */}
            <ComponentHeader
                headerLink={headerLink}
                primaryText='Products'
                secondaryText='Manage and view all products in your inventory'
                searchPlaceholder='Search by name, sku, barcode...'
                setDebounceSearch={setDebounceSearch}
                className={"mb-5 justify-between"}

                btnTitle='Add'
                btnOnClick={() => navigate("add-product")}

                addButton2={true}
                btn2Title='Bulk Upload'
                btn2OnClick={() => setIsShow(true)}
            />

            {/* wizards */}
            <div className="w-full mt-5">
                <ul className="flex items-center text-center gap-2">
                    <li>
                        <div
                            className={`
                                ${activeTab === 1 ? '!bg-primary text-white' : ''}
                                block rounded-t-full bg-[#f3f2ee] px-2 py-1 w-36 cursor-pointer
                            `}
                            onClick={() => setActiveTab(1)}
                        >
                            <p className='-mb-1'>Finished Product</p>
                        </div>
                    </li>

                    <li>
                        <div className={`
                                ${activeTab === 2 ? '!bg-primary text-white' : ''} 
                                block rounded-t-full bg-[#f3f2ee] px-2 py-1 w-36 cursor-pointer
                            `}
                            onClick={() => setActiveTab(2)}
                        >
                            <p className='-mb-1'>Raw Product</p>
                        </div>
                    </li>
                </ul>
            </div>

            {/* Item table */}
            <ItemTable
                columns={activeTab == 1 ? colName_finished : colName_raw}
                items={productList?.data}
                edit={true}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                setLimit={setLimit}
                totalPage={productList?.meta?.totalPages}
                handleEdit={handleEdit}
                handleDelete={handleDelete}
                isLoading={isLoading}
            />

            {/* <AddModal
                isShow={isShow}
                setIsShow={setIsShow}
                title="Add Raw Product"
            >
                <RawForm
                    setIsShow={setIsShow}
                    editRawProduct={editRawProduct}
                />
            </AddModal> */}

            <AddModal
                isShow={isShow}
                setIsShow={setIsShow}
                title="Bulk Upload"
                maxWidth='50'
            >
                <BulkUploadModal
                    onCancel={() => setIsShow(false)}
                />
            </AddModal>

        </div >
    )
}

export default Product;