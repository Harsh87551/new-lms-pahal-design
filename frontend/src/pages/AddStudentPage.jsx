import React from "react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../components/layout/AdminLayout";
import AddStudentModal from "../components/modals/AddStudentModal";

const AddStudentPage = () => {
  const navigate = useNavigate();

  const handleClose = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/students");
    }
  };

  const handleStudentCreated = (student, generatedId) => {
    navigate("/students");
  };

  return (
    <AdminLayout>
      <div className="students-page-container" style={{ minHeight: "80vh" }}>
        <AddStudentModal
          isOpen={true}
          onClose={handleClose}
          onStudentCreated={handleStudentCreated}
        />
      </div>
    </AdminLayout>
  );
};

export default AddStudentPage;
