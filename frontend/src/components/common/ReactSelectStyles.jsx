import React from "react";
import { components, } from "react-select";
/**
 * Custom Option component with a native styled checkbox for multi-select dropdowns
 */
export const CheckboxOption = (props) => {
    return (<components.Option {...props}>
      <div style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            width: "100%",
            cursor: "pointer",
            userSelect: "none",
        }}>
        <input type="checkbox" checked={props.isSelected} onChange={() => { }} style={{
            cursor: "pointer",
            width: "14px",
            height: "14px",
            accentColor: "#2563eb",
            margin: 0,
            flexShrink: 0,
            pointerEvents: "none",
        }}/>
        <span style={{
            fontSize: "12px",
            color: props.isSelected ? "#1e293b" : "#475569",
            fontWeight: props.isSelected ? 600 : 400,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
        }}>
          {props.label}
        </span>
      </div>
    </components.Option>);
};
/**
 * ValueContainer that renders multiple selections as clean, single-line comma-separated text
 * spanning 100% of the box width without awkward chip pills or premature truncation.
 */
export const CommaValueContainer = ({ children, ...props }) => {
    const selected = props.getValue();
    const commaText = selected.map((s) => s.label).join(", ");
    const isTyping = Boolean(props.selectProps.inputValue);
    return (<components.ValueContainer {...props}>
      {commaText && !isTyping && (<div title={commaText} style={{
                position: "absolute",
                left: "8px",
                right: "4px",
                top: 0,
                bottom: 0,
                display: "flex",
                alignItems: "center",
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
                fontSize: "12px",
                color: "#334155",
                fontWeight: 500,
                pointerEvents: "none",
            }}>
          {commaText}
        </div>)}
      {children}
    </components.ValueContainer>);
};
/**
 * Styles for filter multi-select dropdowns (34px height)
 */
export const filterMultiSelectStyles = {
    container: (base) => ({
        ...base,
        width: "100%",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "34px",
        height: "34px",
        borderRadius: "3px",
        borderColor: state.isFocused ? "#0284c7" : "#CBD5E1",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(2, 132, 199, 0.2)" : "none",
        fontSize: "12px",
        backgroundColor: "#ffffff",
        "&:hover": {
            borderColor: state.isFocused ? "#0284c7" : "#94A3B8",
        },
    }),
    valueContainer: (base, state) => ({
        ...base,
        height: "34px",
        padding: "0 8px",
        overflow: "hidden",
        whiteSpace: "nowrap",
        textOverflow: "ellipsis",
        caretColor: state.hasValue && !state.selectProps.inputValue ? "transparent" : "#334155",
    }),
    input: (base) => ({
        ...base,
        margin: 0,
        padding: 0,
        fontSize: "12px",
        color: "#334155",
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#94A3B8",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "34px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "0 4px",
        color: "#64748B",
        "&:hover": { color: "#334155" },
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "0 4px",
        color: "#64748B",
        "&:hover": { color: "#ef4444" },
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        fontSize: "12px",
        zIndex: 99999,
        boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)",
        border: "1px solid #E2E8F0",
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "220px",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "12px",
        padding: "6px 8px",
        backgroundColor: state.isSelected ? "#f1f5f9" : state.isFocused ? "#f8fafc" : "transparent",
        color: "#1e293b",
        cursor: "pointer",
        borderRadius: "2px",
        "&:active": {
            backgroundColor: "#e2e8f0",
        },
    }),
};
/**
 * Dynamic factory for single-select styles (e.g. 34px for filter bars, 38px for standard forms)
 */
export const createSingleSelectStyles = (height = 34, borderRadius = 4, fontSize = 13) => ({
    container: (base) => ({
        ...base,
        width: "100%",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: `${height}px`,
        height: `${height}px`,
        borderRadius: `${borderRadius}px`,
        borderColor: state.isFocused ? "#0284c7" : "#cbd5e1",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(2, 132, 199, 0.2)" : "none",
        fontSize: `${fontSize}px`,
        backgroundColor: "#ffffff",
        "&:hover": {
            borderColor: state.isFocused ? "#0284c7" : "#94a3b8",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: `${height}px`,
        padding: "0 10px",
    }),
    input: (base) => ({
        ...base,
        margin: 0,
        padding: 0,
        fontSize: `${fontSize}px`,
        color: "#1e293b",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: `${fontSize}px`,
        color: "#1e293b",
        fontWeight: 500,
    }),
    placeholder: (base) => ({
        ...base,
        fontSize: `${fontSize}px`,
        color: "#94a3b8",
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: `${height}px`,
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "0 6px",
        color: "#64748b",
        "&:hover": { color: "#1e293b" },
    }),
    clearIndicator: (base) => ({
        ...base,
        padding: "0 4px",
        color: "#64748b",
        "&:hover": { color: "#ef4444" },
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
    menu: (base) => ({
        ...base,
        fontSize: `${fontSize}px`,
        zIndex: 99999,
        boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)",
        border: "1px solid #e2e8f0",
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "220px",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: `${fontSize}px`,
        padding: "7px 10px",
        backgroundColor: state.isSelected ? "#0284c7" : state.isFocused ? "#f0f9ff" : "transparent",
        color: state.isSelected ? "#ffffff" : "#1e293b",
        cursor: "pointer",
        borderRadius: "3px",
    }),
});
export const filterSingleSelectStyles = createSingleSelectStyles(34, 3, 12);
export const standard38SelectStyles = createSingleSelectStyles(38, 6, 13);
export const formSingleSelectStyles = createSingleSelectStyles(38, 6, 13);
export const drawerSelectStyles = createSingleSelectStyles(34, 4, 12);

export const toolbarFilterSelectStyles = {
    ...createSingleSelectStyles(40, 8, 13),
    container: (base) => ({
        ...base,
        minWidth: "155px",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "40px",
        height: "40px",
        borderRadius: "8px",
        borderColor: state.isFocused ? "#3b82f6" : "#e2e8f0",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.2)" : "none",
        fontSize: "13px",
        fontWeight: 500,
        backgroundColor: state.isFocused ? "#ffffff" : "#f8fafc",
        cursor: "pointer",
        "&:hover": {
            borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
            backgroundColor: "#ffffff",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: "40px",
        padding: "0 8px 0 32px",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "13px",
        color: "#334155",
        fontWeight: 500,
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "40px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "0 8px",
        color: "#64748b",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
};

export const paginationSelectStyles = {
    ...createSingleSelectStyles(30, 6, 12),
    container: (base) => ({
        ...base,
        width: "72px",
        display: "inline-block",
    }),
    control: (base, state) => ({
        ...base,
        minHeight: "30px",
        height: "30px",
        borderRadius: "6px",
        borderColor: state.isFocused ? "#3b82f6" : "#e2e8f0",
        backgroundColor: state.isFocused ? "#ffffff" : "#f8fafc",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(59, 130, 246, 0.2)" : "none",
        fontSize: "12px",
        fontWeight: 500,
        cursor: "pointer",
        "&:hover": {
            borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
            backgroundColor: "#ffffff",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: "30px",
        padding: "0 6px",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "12px",
        color: "#334155",
        fontWeight: 500,
    }),
    indicatorsContainer: (base) => ({
        ...base,
        height: "30px",
    }),
    dropdownIndicator: (base) => ({
        ...base,
        padding: "0 4px",
        color: "#64748b",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
};

export const modalFormSelectStyles = {
    ...createSingleSelectStyles(38, 8, 13),
    control: (base, state) => ({
        ...base,
        minHeight: "38px",
        height: "38px",
        borderRadius: "8px",
        borderColor: state.isFocused ? "#3b82f6" : "#cbd5e1",
        boxShadow: state.isFocused ? "0 0 0 3px rgba(59, 130, 246, 0.18)" : "none",
        fontSize: "13px",
        backgroundColor: "#ffffff",
        "&:hover": {
            borderColor: state.isFocused ? "#3b82f6" : "#94a3b8",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        height: "38px",
        padding: "0 10px",
    }),
    singleValue: (base) => ({
        ...base,
        fontSize: "13px",
        color: "#0f172a",
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999,
    }),
};
