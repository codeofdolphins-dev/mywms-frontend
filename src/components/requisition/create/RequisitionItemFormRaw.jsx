import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Input from '../../inputs/Input';
import Button from '../../inputs/Button';
import { Controller, useForm } from 'react-hook-form';
import RHSelect from "../../inputs/RHF/Select.RHF";
import { debounce } from 'lodash';
import fetchData from '../../../Backend/fetchData.backend';
import { productOptionLabel, productOptionFilter } from '../../../utils/productOption';
import { categoryQueryParam } from '../../../utils/categoryQuery';

const RequisitionItemFormRaw = ({
    setIsShow,
    selectedItems,
    setSelectedItems = () => { },
    /** category ids the receiving location may stock; empty = unrestricted */
    categoryIds = [],
    /** an already-added row to edit in place; null adds a new one */
    editItem = null
}) => {
    const isEdit = Boolean(editItem);

    /** the row being edited is not a duplicate of itself, so leave its product selectable */
    const hiddenIds = selectedItems?.filter(i => i.id !== editItem?.id).map(i => i.id) ?? [];

    const { handleSubmit, control, register, watch, setValue, reset, formState: { errors }, } = useForm({
        defaultValues: {
            barcode: editItem?.barcode ?? "",
            name: "",
            sku: editItem?.sku ?? "",
            uom: editItem?.uom ?? "",
            priceLimit: editItem?.priceLimit ?? "",
            reqQty: editItem?.reqQty ?? ""
        }
    });

    const [searchText, setSearchText] = useState("");
    const [errorText, setErrorText] = useState("");
    const [availCategory, setAvailCategory] = useState(null);

    /** only offer products the receiving location is allowed to stock */
    const { data, isLoading, error, isError } = fetchData.TQProductList({
        type: "raw",
        noLimit: true,
        ...categoryQueryParam(categoryIds)
    });


    const name = watch("name");
    const barcode = watch("barcode");

    /** a saved row keeps only the product's name, so re-attach the whole option once the list is in */
    const editProduct = useMemo(
        () => (editItem && data?.data ? data.data.find(p => p.id === editItem.id) ?? null : null),
        [editItem, data?.data]
    );

    useEffect(() => {
        if (editProduct) setValue("name", editProduct);
    }, [editProduct, setValue]);

    /** Reset restores the row being edited rather than blanking the form */
    function resetForm() {
        reset({
            barcode: editItem?.barcode ?? "",
            name: editProduct,
            sku: editItem?.sku ?? "",
            uom: editItem?.uom ?? "",
            priceLimit: editItem?.priceLimit ?? "",
            reqQty: editItem?.reqQty ?? ""
        });
    }

    // When dropdown product is selected, update barcode, sku, uom
    useEffect(() => {
        setValue("sku", name?.sku || "");
        setValue("uom", name?.unit_type || "");
        
        // Only update barcode if it's different to avoid interrupting typing
        if (name?.barcode && name.barcode !== barcode) {
            setValue("barcode", name.barcode);
        }
    }, [name]);

    // When barcode is scanned/typed, update the selected product
    useEffect(() => {
        if (barcode && barcode !== name?.barcode && data?.data) {
            const product = data.data.find(i => i.barcode === barcode);
            if (product) {
                setValue("name", product);
            }
        }
    }, [barcode, data?.data]);


    function submitForm(data) {
        const item = { ...data, id: name?.id, name: name?.name };

        setSelectedItems(prev => isEdit
            ? prev.map(it => (it.id === editItem.id ? item : it))
            : [...prev, item]
        );

        reset();
        setIsShow(false);
    }


    return (
        <div className="panel" id="forms_grid">

            <form onSubmit={handleSubmit(submitForm)}>
                {/* form */}
                <div className='space-y-5'>

                    {/* 1st */}
                    <div className="grid grid-cols-3 gap-5">
                        {/* Barcode */}
                        <div>
                            <Input
                                label="Barcode"
                                placeholder="barcode"
                                {...register("barcode")}
                                autoFocus={true}
                            // disabled={true}
                            />
                        </div>

                        {/* product name */}
                        <div>
                            <Controller
                                name="name"
                                control={control}
                                rules={{
                                    required: "This field is required!!!"
                                }}
                                render={({ field: { value, onChange, ref }, fieldState: { error } }) => (
                                    <RHSelect
                                        ref={(el) => {
                                            ref({
                                                focus: () => el?.focus(),
                                            });
                                        }}
                                        value={value}
                                        onChange={onChange}

                                        label="Product Name"
                                        options={data?.data}
                                        formatOptionLabel={productOptionLabel}
                                        filterOption={productOptionFilter}
                                        error={error?.message}
                                        // required={true}
                                        isLoading={isLoading}
                                        disabled={isLoading}
                                        objectReturn={true}
                                        hiddenIds={hiddenIds}
                                    />
                                )}
                            />
                        </div>

                        {/* SKU / code */}
                        <div>
                            <Input
                                label="Product code / SKU"
                                placeholder="product code / SKU"
                                {...register("sku")}
                                disabled={true}
                            />
                        </div>
                    </div>

                    {/* 2nd */}
                    <div className="grid grid-cols-3 gap-5">
                        {/* uom */}
                        <div>
                            <Input
                                label="Unit of masure"
                                placeholder="uom"
                                {...register("uom")}
                                disabled={true}
                            />
                        </div>

                        {/* Price Limit */}
                        <div>
                            <Input
                                label="Price Limit"
                                placeholder="Enter limit"
                                {...register("priceLimit", {
                                    required: {
                                        message: "price limit required!!!",
                                        value: true
                                    }
                                })}
                                error={errors.priceLimit?.message}
                                required={true}
                            />
                        </div>

                        {/* Req Qty */}
                        <div>
                            <Input
                                label="Req Qty."
                                placeholder="Enter Qty"
                                {...register("reqQty", {
                                    required: {
                                        message: "request qty required!!!",
                                        value: true
                                    }
                                })}
                                error={errors.reqQty?.message}
                                required={true}
                            />
                        </div>
                    </div>

                    {/* 3rd row */}
                    <div className="flex items-center justify-end gap-10 !mt-8">
                        <button
                            className='btn btn-outline-dark'
                            onClick={resetForm}
                            type='button'
                        >Reset</button>
                        <Button
                            type="submit"
                            className="btn btn-primary"
                        >
                            {isEdit ? "Update Item" : "Add Item"}
                        </Button>
                    </div>
                </div>
            </form>
        </div>
    )
}

export default RequisitionItemFormRaw;