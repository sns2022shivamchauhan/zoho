import os
import zipfile

def create_zoho_widget_zip():
    zip_filename = "restaurant_pos.zip"
    if os.path.exists(zip_filename):
        os.remove(zip_filename)
        
    print(f"Creating {zip_filename} with forward slashes and Unix format...")
    
    with zipfile.ZipFile(zip_filename, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        # 1. Add manifest files in root
        for root_file in ["manifest.json", "plugin-manifest.json"]:
            if os.path.exists(root_file):
                info = zipfile.ZipInfo(root_file)
                info.create_system = 3 # Unix
                with open(root_file, 'rb') as f:
                    zf.writestr(info, f.read())
                print(f"  Added {root_file}")
                
        # 2. Add app folder recursively with forward slashes
        for root, dirs, files in os.walk("app"):
            for file in files:
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, ".").replace("\\", "/")
                info = zipfile.ZipInfo(rel_path)
                info.create_system = 3 # Unix
                with open(full_path, 'rb') as f:
                    zf.writestr(info, f.read())
                print(f"  Added {rel_path}")
                
    print(f"Successfully packaged {zip_filename}!")

if __name__ == "__main__":
    create_zoho_widget_zip()
