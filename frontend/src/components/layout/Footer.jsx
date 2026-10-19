import React, { useState, useEffect } from "react";
import { Eye } from "lucide-react";
import "./Footer.css";
const Footer = () => {
    const [ipAddress, setIpAddress] = useState("223.190.83.36");
    useEffect(() => {
        // Attempt to fetch public IP, fallback to 223.190.83.36 if offline or fails
        const fetchUserIp = async () => {
            try {
                const res = await fetch("https://api.ipify.org?format=json");
                if (res.ok) {
                    const data = await res.json();
                    if (data.ip) {
                        setIpAddress(data.ip);
                    }
                }
            }
            catch {
                // Fallback IP remains 223.190.83.36
            }
        };
        fetchUserIp();
    }, []);
    return (<footer className="crm-footer">
      <div className="crm-footer-left">
        Copyright &copy; {new Date().getFullYear()}{" "}
        <span className="crm-footer-brand">Pahal Design,</span> All rights reserved
      </div>
      <div className="crm-footer-right">
        <span className="crm-footer-eye-icon">
          <Eye size={15} color="#e53935" fill="#e53935"/>
        </span>
        <span>{ipAddress}</span>
      </div>
    </footer>);
};
export default Footer;
