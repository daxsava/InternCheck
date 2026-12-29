/** Fictional students for the demo. */
export const DEMO_STUDENTS = `
Aarav Mehta,aarav.mehta@students.example,Computer Engineering,3
Diya Shah,diya.shah@students.example,Computer Engineering,2
Kabir Joshi,kabir.joshi@students.example,Information Technology,3
Riya Patel,riya.patel@students.example,Information Technology,4
Vivaan Desai,vivaan.desai@students.example,Mechanical Engineering,3
Ananya Trivedi,ananya.trivedi@students.example,Electrical Engineering,2
Arjun Nair,arjun.nair@students.example,Petroleum Engineering,4
Ishita Rao,ishita.rao@students.example,Chemical Engineering,3
Harsh Solanki,harsh.solanki@students.example,Civil Engineering,2
Meera Iyer,meera.iyer@students.example,Computer Engineering,4
Yash Parmar,yash.parmar@students.example,Electronics and Communication,3
Sneha Kulkarni,sneha.kulkarni@students.example,Business Administration,1
Rohan Bhatt,rohan.bhatt@students.example,Computer Engineering,1
Zoya Khan,zoya.khan@students.example,Liberal Studies,2
Dev Chauhan,dev.chauhan@students.example,Mechanical Engineering,4
Nisha Reddy,nisha.reddy@students.example,Information Technology,2
Aditya Verma,aditya.verma@students.example,Electrical Engineering,3
Tanvi Dave,tanvi.dave@students.example,Business Administration,2
`
  .trim()
  .split("\n")
  .map((line) => {
    const [name = "", email = "", branch = "", year = ""] = line.split(",");
    return { name, email, branch, year };
  });

/** Four students who reported the same UPI ID. None of them posted QuickHire Global. */
export const REPORTED_UPI = "quickhire.demo@examplebank";
export const UPI_REPORTERS = ["diya.shah", "kabir.joshi", "ishita.rao", "yash.parmar"].map((name) => `${name}@students.example`);
